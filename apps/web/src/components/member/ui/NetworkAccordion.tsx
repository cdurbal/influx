"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { ChevronDownIcon, StarIcon } from "@/components/ui/icons";
import {
  NETWORK_HEAD_LINE_CLASSES,
  NETWORK_HEADING_CLASSES,
  NETWORK_LIST_CLASSES,
  NETWORK_PANEL_CLASSES,
  NETWORK_STAR_CLASSES,
  NETWORK_TOGGLE_CLASSES,
  networkChevronClasses,
  networkHeadClasses,
  networkItemClasses,
  networkStarIconClasses,
  networkStatusClasses,
  NETWORK_STATUSES_CLASSES,
} from "./network-accordion-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** One thing the head says under the name: a state of the line or of a verification, written, with its own icon. */
export type NetworkAccordionStatus = {
  id: string;
  content: ReactNode;
  /** The state that celebrates when its row becomes complete (it pops in, instantly under reduced motion). */
  celebrates?: boolean;
};

/** One network of the list: the screen says its name, its states and what its panel holds. */
export type NetworkAccordionItem = {
  id: string;
  /** The name of the network, with what tells two accounts of the same one apart. */
  name: string;
  /** The main account: exactly one in the list. */
  primary: boolean;
  /** Everything the line asks is there: the row celebrates when it becomes so. */
  complete: boolean;
  open: boolean;
  /** The mark of the network, decorative, before the name. */
  icon?: ReactNode;
  /** What the head says under the name, in order: read with the name by the screen reader. Absent: nothing to say. */
  statuses?: readonly NetworkAccordionStatus[];
  /** A field of the panel is in error. */
  error?: boolean;
  /** The `data-*` of the screen, set on the row. */
  attributes?: Readonly<Record<`data-${string}`, string>>;
  children?: ReactNode;
};

export type NetworkAccordionProps = {
  networks: readonly NetworkAccordionItem[];
  onToggle: (id: string) => void;
  /** The star of a row was pressed, the main one included (the screen says it already is). */
  onPrimary: (id: string) => void;
  labels: {
    /** The name of the filled star. */
    primary: (name: string) => string;
    /** The name of an empty star. */
    makePrimary: (name: string) => string;
  };
  /** The id of the text that says who sees which account is the main one. */
  primaryDescribedBy?: string;
  /** A frozen profile: the rows still open, the stars do nothing. */
  readOnly?: boolean;
  className?: string;
};

/** The id of the list of the states of a row, which describes the button that opens it. */
export function networkStatusesId(id: string): string {
  return `${id}-statuses`;
}

/** The id of the button that opens a row: where the screen sends the focus after a removal. */
export function networkToggleId(id: string): string {
  return `${id}-toggle`;
}

/** What changed from one rendering to the next, read while rendering: never at the first one. */
function useFresh(key: string): readonly string[] {
  const [seen, setSeen] = useState<{ key: string; fresh: readonly string[] }>({
    key,
    fresh: [],
  });
  if (seen.key !== key) {
    const before = seen.key.split(" ");
    setSeen({
      key,
      fresh: key.split(" ").filter((id) => id !== "" && !before.includes(id)),
    });
  }
  return seen.fresh;
}

/**
 * The networks of a creator, one row each (C44): the mark and the name open the row (the screen decides how many
 * stay open), the states of the row are written under them and read with the name; the star names the main account,
 * said by its name and `aria-pressed`, never by its colour alone. A closed panel stays in the page, hidden. The component holds no rule: which row is open, complete or in error is the screen's.
 */
export function NetworkAccordion({
  networks,
  onToggle,
  onPrimary,
  labels,
  primaryDescribedBy,
  readOnly = false,
  className,
  ...rest
}: NetworkAccordionProps & PassThroughProps) {
  const completed = useFresh(
    networks
      .filter((network) => network.complete)
      .map((network) => network.id)
      .join(" "),
  );
  const chosen = useFresh(
    networks
      .filter((network) => network.primary)
      .map((network) => network.id)
      .join(" "),
  );
  return (
    <ul
      {...passThroughOf(rest)}
      className={cn(NETWORK_LIST_CLASSES, className)}
    >
      {networks.map((network) => {
        const toggleId = networkToggleId(network.id);
        const panelId = `${network.id}-panel`;
        const statusesId = networkStatusesId(network.id);
        const statuses = network.statuses ?? [];
        const starLabel = network.primary
          ? labels.primary(network.name)
          : labels.makePrimary(network.name);
        return (
          <li
            key={network.id}
            {...network.attributes}
            data-open={network.open}
            data-error={network.error ? "" : undefined}
            className={networkItemClasses(network.open)}
          >
            <div
              className={networkHeadClasses(completed.includes(network.id))}
              data-network-head=""
            >
              <div className={NETWORK_HEAD_LINE_CLASSES}>
                <h3 className={NETWORK_HEADING_CLASSES}>
                  <button
                    type="button"
                    id={toggleId}
                    aria-expanded={network.open}
                    aria-controls={panelId}
                    aria-describedby={
                      statuses.length === 0 ? undefined : statusesId
                    }
                    onClick={() => onToggle(network.id)}
                    className={NETWORK_TOGGLE_CLASSES}
                  >
                    {network.icon}
                    {network.name}
                  </button>
                </h3>
                <button
                  type="button"
                  aria-pressed={network.primary}
                  aria-label={starLabel}
                  title={starLabel}
                  aria-describedby={primaryDescribedBy}
                  disabled={readOnly}
                  onClick={() => onPrimary(network.id)}
                  className={NETWORK_STAR_CLASSES}
                >
                  <StarIcon
                    aria-hidden="true"
                    className={networkStarIconClasses(
                      network.primary,
                      chosen.includes(network.id),
                    )}
                  />
                </button>
                <ChevronDownIcon
                  aria-hidden="true"
                  className={networkChevronClasses(network.open)}
                />
              </div>
              {statuses.length === 0 ? null : (
                <ul id={statusesId} className={NETWORK_STATUSES_CLASSES}>
                  {statuses.map((status) => (
                    <li
                      key={status.id}
                      className={networkStatusClasses(
                        status.celebrates === true &&
                          completed.includes(network.id),
                      )}
                    >
                      {status.content}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div
              id={panelId}
              role="group"
              aria-labelledby={toggleId}
              hidden={!network.open}
              className={network.open ? NETWORK_PANEL_CLASSES : undefined}
            >
              {network.children}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
