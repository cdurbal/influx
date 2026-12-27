// The one main navigation of the backoffice (docs/mvp/17b §1.7; 02 §21.5 point 8; D74, D109, sn-fiche
// "Poste de travail" and "Backoffice de 768 à 1 023 px"), drawn from what bo-nav.ts decides: the
// rail from lg, a compact horizontal list from md to lg, restyled by CSS alone. The sub-entries of
// the active entry, and those of « Files » on the dashboard too, are a list nested in its item, right
// after its link (keyboard order); in the strip, that item takes a line of its own. One `aria-current` per page: the entry of a single
// screen, else the current sub-entry. Pure: the items, the place and the link component come as
// props, so that a test renders it without the router (tests/bo-nav-ui.test.ts). The queues sit under
// surtitles that name their list (RUC-B §4.3), under the short labels of the mockup. The figures are
// drawn only when `counters` is given: written, never by the colour alone, and no zero is made up
// (E04.1-CA06, CA07).
import type { ComponentType, ReactNode } from "react";
import { messages } from "@/messages/fr";
import {
  entryStateOf,
  openSubEntriesOf,
  subGroupsOf,
  type ActivePlace,
  type NavItem,
  type QueueCount,
  type QueueCounters,
  type RailKey,
  type Section,
} from "./bo-nav";
import {
  BellIcon,
  BriefcaseIcon,
  CheckIcon,
  FlagIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  SearchIcon,
  SettingsIcon,
  UsersRoundIcon,
} from "./ui/icons";
import { cn } from "./ui/class-names";
import { FLASH_CLASSES } from "./home-classes";
import { NOTHING_FLASHED, type Flashed } from "./use-queue-overview";
import {
  NAV_CLASSES,
  NAV_COUNT_CLASSES,
  NAV_COUNT_ICON_CLASSES,
  NAV_COUNTS_CLASSES,
  NAV_EMPTY_CLASSES,
  NAV_ICON_CLASSES,
  NAV_LATE_CLASSES,
  NAV_LIST_CLASSES,
  navCellClasses,
  navLinkClasses,
  SUB_NAV_GROUP_CLASSES,
  SUB_NAV_GROUPED_ITEM_CLASSES,
  SUB_NAV_GROUPED_LIST_CLASSES,
  SUB_NAV_GROUPS_CLASSES,
  SUB_NAV_LIST_CLASSES,
  SUB_NAV_SURTITLE_CLASSES,
  subNavLinkClasses,
} from "./shell-classes";

const ENTRY_ICONS: Record<RailKey, typeof InboxIcon> = {
  dashboard: LayoutDashboardIcon,
  queues: InboxIcon,
  conversations: MessageSquareIcon,
  accounts: UsersRoundIcon,
  creatorSearch: SearchIcon,
  deals: BriefcaseIcon,
  alerts: BellIcon,
  admin: SettingsIcon,
};

export type BoNavLinkProps = {
  href: string;
  className: string;
  "aria-current"?: "page";
  children: ReactNode;
};

/** A sub-entry's own short label, else the name of its screen. */
function railLabelOf(key: Section["key"]): string {
  const short: Partial<Record<Section["key"], string>> = messages.nav.rail;
  return short[key] ?? messages.nav[key];
}

/** The class of a figure, lit when « Actualiser » found it changed. */
function lit(classes: string, flashed: Flashed, name: string): string {
  return flashed.keys.has(name) ? cn(classes, FLASH_CLASSES) : classes;
}

/** The figures of « Files »: the total, then its late entries as a flag, a number and read words. */
function EntryFigures({
  figures,
  flashed,
}: {
  figures: QueueCount;
  flashed: Flashed;
}) {
  return (
    <span className={NAV_COUNTS_CLASSES}>
      <span
        key={flashed.run}
        className={lit(NAV_COUNT_CLASSES, flashed, "total.pending")}
      >
        {figures.count}
      </span>
      {figures.late === null || figures.late === 0 ? null : (
        <>
          {" "}
          <span
            key={`late-${flashed.run}`}
            className={lit(NAV_LATE_CLASSES, flashed, "total.overdue")}
          >
            <FlagIcon aria-hidden="true" className={NAV_COUNT_ICON_CLASSES} />
            {figures.late}
            <span className="sr-only"> {messages.shell.overdue}</span>
          </span>
        </>
      )}
    </span>
  );
}

/** The number of a queue; an empty one shows a check, its word read. */
function QueueFigure({
  figures,
  flashed,
  name,
}: {
  figures: QueueCount;
  flashed: Flashed;
  name: string;
}) {
  return (
    <span key={flashed.run} className={lit(NAV_COUNTS_CLASSES, flashed, name)}>
      {figures.count === 0 ? (
        <span className={NAV_EMPTY_CLASSES}>
          <CheckIcon aria-hidden="true" className={NAV_COUNT_ICON_CLASSES} />
          <span className="sr-only">{messages.shell.emptyQueue}</span>
        </span>
      ) : (
        <span className={NAV_COUNT_CLASSES}>{figures.count}</span>
      )}
    </span>
  );
}

export function BoNav({
  items,
  place,
  counters,
  flashed = NOTHING_FLASHED,
  LinkComponent,
}: {
  items: readonly NavItem[];
  place: ActivePlace | null;
  /** The figures of the queues as served (02c C57); absent while unread or when the read fails. */
  counters?: QueueCounters;
  /** The figures « Actualiser » found changed. */
  flashed?: Flashed;
  LinkComponent: ComponentType<BoNavLinkProps>;
}) {
  const subList = (
    sections: readonly Section[],
    grouped = false,
    labelledBy?: string,
  ) => (
    <ul
      aria-labelledby={labelledBy}
      className={grouped ? SUB_NAV_GROUPED_LIST_CLASSES : SUB_NAV_LIST_CLASSES}
    >
      {sections.map((section) => {
        const isCurrent = section.key === place?.section;
        const figures = counters?.sections[section.key];
        return (
          <li
            key={section.key}
            className={grouped ? SUB_NAV_GROUPED_ITEM_CLASSES : undefined}
          >
            <LinkComponent
              href={section.href}
              aria-current={isCurrent ? "page" : undefined}
              className={subNavLinkClasses(isCurrent)}
            >
              {railLabelOf(section.key)}
              {figures === undefined ? null : (
                <>
                  {" "}
                  <QueueFigure
                    figures={figures}
                    flashed={flashed}
                    name={`${section.key}.pending`}
                  />
                </>
              )}
            </LinkComponent>
          </li>
        );
      })}
    </ul>
  );
  /** One list, or one per surtitle once the sub-entries have groups. */
  const subMenu = (sections: readonly Section[]) =>
    sections.every((section) => section.group === undefined) ? (
      subList(sections)
    ) : (
      <div className={SUB_NAV_GROUPS_CLASSES}>
        {subGroupsOf(sections).map(({ group, sections: grouped }) => {
          const id = group === null ? undefined : `bo-nav-group-${group}`;
          return (
            <div
              key={group ?? grouped[0]?.key}
              className={SUB_NAV_GROUP_CLASSES}
            >
              {group === null ? null : (
                <p id={id} className={SUB_NAV_SURTITLE_CLASSES}>
                  {messages.shell.navGroups[group]}
                </p>
              )}
              {subList(grouped, true, id)}
            </div>
          );
        })}
      </div>
    );
  return (
    <nav aria-label={messages.nav.label} className={NAV_CLASSES}>
      <ul className={NAV_LIST_CLASSES}>
        {items.map((item) => {
          const state = entryStateOf(item, place);
          const subEntries = openSubEntriesOf(item, place);
          const total = item.key === "queues" ? counters?.total : undefined;
          const Icon = ENTRY_ICONS[item.key];
          return (
            <li
              key={item.key}
              className={navCellClasses(subEntries.length > 0)}
            >
              <LinkComponent
                href={item.href}
                aria-current={state === "current" ? "page" : undefined}
                className={navLinkClasses(state)}
              >
                <Icon aria-hidden="true" className={NAV_ICON_CLASSES} />
                {messages.nav[item.key]}
                {total === undefined ? null : (
                  <>
                    {" "}
                    <EntryFigures figures={total} flashed={flashed} />
                  </>
                )}
              </LinkComponent>
              {subEntries.length === 0 ? null : subMenu(subEntries)}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
