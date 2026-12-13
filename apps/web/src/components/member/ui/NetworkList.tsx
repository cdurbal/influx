"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { ChevronRightIcon, StarIcon } from "@/components/ui/icons";
import {
  NETWORK_CHEVRON_CLASSES,
  NETWORK_HANDLE_CLASSES,
  NETWORK_HEADING_CLASSES,
  NETWORK_LINK_CLASSES,
  NETWORK_LIST_CLASSES,
  NETWORK_ROW_BODY_CLASSES,
  NETWORK_ROW_CLASSES,
  NETWORK_ROW_MEDIA_CLASSES,
  NETWORK_STAR_CLASSES,
  NETWORK_STAR_MARK_CLASSES,
  NETWORK_STATUSES_CLASSES,
  networkStarIconClasses,
  networkStatusClasses,
} from "./network-list-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** One thing a row says under the name: a state of the line or of a verification, written, with its own icon. */
export type NetworkStatus = {
  id: string;
  content: ReactNode;
  /** The state that celebrates when it appears (it pops in, instantly under reduced motion). */
  celebrates?: boolean;
};

/** One network of the list: the screen says its name, where it leads and its states. */
export type NetworkListItem = {
  id: string;
  /** The name of the network, as the row writes it. */
  name: string;
  /** The name the star is given, with what tells two accounts of the same network apart; absent, `name`. */
  starName?: string;
  /** The page of the network: the whole row, the star apart, is a link to it. */
  href: string;
  /** The name of the link, which says it opens the page of the network. */
  linkLabel: string;
  /** The main account: exactly one in the list. */
  primary: boolean;
  /** The mark of the network, decorative, before the name. */
  icon?: ReactNode;
  /** The handle on the network as it was typed, in plain text: never a link. Absent: nothing to say. */
  handle?: string;
  /** What the row says under the handle, in order: read with the link by the screen reader. */
  statuses?: readonly NetworkStatus[];
  /** A field of the page is in error. */
  error?: boolean;
  /** The `data-*` of the screen, set on the row. */
  attributes?: Readonly<Record<`data-${string}`, string>>;
};

/** The star as a control (`control`, the default): a button apart that moves the main account (step 3, D100). */
type StarControlProps = {
  star?: "control";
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
};

/**
 * The star as a mark (`mark`, D107, step 4): no button, a filled star hidden from the screen reader on the main row
 * alone; the screen says « Compte principal » in words among the states of that row.
 */
type StarMarkProps = {
  star: "mark";
  onPrimary?: never;
  labels?: never;
  primaryDescribedBy?: never;
};

export type NetworkListProps = (StarControlProps | StarMarkProps) & {
  networks: readonly NetworkListItem[];
  /** A frozen profile: the rows still lead, the stars do nothing. */
  readOnly?: boolean;
  className?: string;
};

/** The id of the link of a row: where the screen sends the focus when the page of the network is left. */
export function networkLinkId(id: string): string {
  return `${id}-link`;
}

/** The id of the list of the states of a row, which describes its link. */
export function networkStatusesId(id: string): string {
  return `${id}-statuses`;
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

/** The states of a row or of a page: a list of written states, each with its own icon, the colour never alone. */
export function NetworkStatuses({
  statuses,
  id,
  className,
}: {
  statuses: readonly NetworkStatus[];
  id?: string;
  className?: string;
}) {
  if (statuses.length === 0) {
    return null;
  }
  return (
    <ul id={id} className={cn(NETWORK_STATUSES_CLASSES, className)}>
      {statuses.map((status) => (
        <li
          key={status.id}
          className={networkStatusClasses(status.celebrates === true)}
        >
          {status.content}
        </li>
      ))}
    </ul>
  );
}

/**
 * The networks of a creator, one row each (C44, D100): the mark and the name, a link stretched over the whole row that
 * leads to the page of the network and never opens in place; under the name, the handle in plain text, then the states
 * of the row, written and read with the link; the star names the main account, said by its name and `aria-pressed`,
 * never by its colour alone, and it is a control apart that never leaves the page. With `star="mark"` (D107) the star
 * is only a mark of the main row, hidden from the screen reader, its words being among the states. The component holds
 * no rule: which row is complete, in error or main is the screen's.
 */
export function NetworkList({
  networks,
  star = "control",
  onPrimary,
  labels,
  primaryDescribedBy,
  readOnly = false,
  className,
  ...rest
}: NetworkListProps & PassThroughProps) {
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
        const statuses = network.statuses ?? [];
        const statusesId = networkStatusesId(network.id);
        const starName = network.starName ?? network.name;
        const starLabel =
          labels === undefined
            ? undefined
            : network.primary
              ? labels.primary(starName)
              : labels.makePrimary(starName);
        return (
          <li
            key={network.id}
            {...network.attributes}
            data-error={network.error ? "" : undefined}
            className={NETWORK_ROW_CLASSES}
          >
            {network.icon === undefined ? null : (
              <div className={NETWORK_ROW_MEDIA_CLASSES}>{network.icon}</div>
            )}
            <div className={NETWORK_ROW_BODY_CLASSES}>
              <h3 className={NETWORK_HEADING_CLASSES}>
                <a
                  id={networkLinkId(network.id)}
                  href={network.href}
                  aria-label={network.linkLabel}
                  aria-describedby={
                    statuses.length === 0 ? undefined : statusesId
                  }
                  className={NETWORK_LINK_CLASSES}
                >
                  {network.name}
                </a>
              </h3>
              {network.handle === undefined || network.handle === "" ? null : (
                <p className={NETWORK_HANDLE_CLASSES} data-network-handle="">
                  {network.handle}
                </p>
              )}
              <NetworkStatuses statuses={statuses} id={statusesId} />
            </div>
            {star === "mark" ? (
              <span
                aria-hidden="true"
                data-star-mark=""
                className={NETWORK_STAR_MARK_CLASSES}
              >
                {network.primary ? (
                  <StarIcon
                    aria-hidden="true"
                    className={networkStarIconClasses(true, false)}
                  />
                ) : null}
              </span>
            ) : (
              <button
                type="button"
                aria-pressed={network.primary}
                aria-label={starLabel}
                title={starLabel}
                aria-describedby={primaryDescribedBy}
                disabled={readOnly}
                onClick={() => onPrimary?.(network.id)}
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
            )}
            <ChevronRightIcon
              aria-hidden="true"
              className={NETWORK_CHEVRON_CLASSES}
            />
          </li>
        );
      })}
    </ul>
  );
}
