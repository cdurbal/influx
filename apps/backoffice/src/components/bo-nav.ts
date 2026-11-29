// The main navigation of the backoffice (docs/mvp/17b §1.2, §1.7; 02 §21.5 point 8; D74, sn-fiche
// "Poste de travail"): the seven entries of the rail in their fixed order, the screens each one
// holds as its sub-entries, which entries a role sees and which entry and screen a path belongs to.
// Pure functions, tested alone (tests/bo-nav.test.ts); BoNav.tsx only draws them.
import type { BackofficeMeResponse } from "@influx/contracts/backoffice-auth";

export type InternalRole = BackofficeMeResponse["role"];

/** The seven entries of 17b §1.2, by their number there (`g` then n keeps it, §1.7). */
export type RailKey =
  | "dashboard"
  | "queues"
  | "accounts"
  | "creatorSearch"
  | "deals"
  | "alerts"
  | "admin";

/** The screens that exist today, each a sub-entry of one entry (17b §1.7, D74). */
export type SectionKey =
  | "home"
  | "brandReviewQueue"
  | "creatorReviewQueue"
  | "portfolioQueue"
  | "verificationCreators"
  | "verificationBrands"
  | "verificationDisputes"
  | "identifierChanges"
  | "campaignReviewQueue"
  | "teamSelectionQueue"
  | "signups"
  | "memberInvitations"
  | "identifiedSearch"
  | "dualControl"
  | "internalAccounts"
  | "apollo"
  | "searchSettings"
  | "registrySources"
  | "health";

/** The surtitles of the queues under Files (17b §1.7; RUC-B §4.3), on the queues served today. */
export type NavGroupKey = "profiles" | "verifications" | "campaigns";

export type Section = {
  key: SectionKey;
  href: string;
  adminOnly: boolean;
  group?: NavGroupKey;
};

export type RailEntry = { key: RailKey; sections: readonly Section[] };

/**
 * 17b §1.2 and §1.7 "Entrées visibles": an entry without a screen has no section and is left out;
 * an entry that appeared never goes away. Administration holds admin screens only: an agent, who
 * has nothing there yet, does not see it (CA63; the server refuses those screens anyway).
 */
export const RAIL_ENTRIES: readonly RailEntry[] = [
  {
    key: "dashboard",
    sections: [{ key: "home", href: "/accueil", adminOnly: false }],
  },
  {
    key: "queues",
    sections: [
      {
        key: "brandReviewQueue",
        href: "/files/profils-marque",
        adminOnly: false,
        group: "profiles",
      },
      // queue 2, the creator profiles to validate (07 RG4; L2G-15)
      {
        key: "creatorReviewQueue",
        href: "/files/profils-createur",
        adminOnly: false,
        group: "profiles",
      },
      // queue 3, the visuals of the portfolio to moderate (07 RG77 to RG85; L2G-16)
      {
        key: "portfolioQueue",
        href: "/files/visuels",
        adminOnly: false,
        group: "profiles",
      },
      // queue 4, two views of one table, never a mixed screen (08 RG61, 17b §3.7)
      {
        key: "verificationCreators",
        href: "/files/verifications-createurs",
        adminOnly: false,
        group: "verifications",
      },
      {
        key: "verificationBrands",
        href: "/files/verifications-marques",
        adminOnly: false,
        group: "verifications",
      },
      // queues 5 and 6 (08 RG77, RG78; 15 RG29): the contests of a badge decision, the handles changed
      {
        key: "verificationDisputes",
        href: "/files/contestations",
        adminOnly: false,
        group: "verifications",
      },
      {
        key: "identifierChanges",
        href: "/files/identifiants-modifies",
        adminOnly: false,
        group: "verifications",
      },
      // queue 7, the campaigns to validate (09 RG5; 17b §3.8; L3C-08)
      {
        key: "campaignReviewQueue",
        href: "/files/campagnes",
        adminOnly: false,
        group: "campaigns",
      },
      // queue 9, the requests for a selection by the team (10 RG61; 15 RG26; 17b §1.7; L3G-13): it closes the
      // list, where the dashboard of Lot 5 will bring « Faire se rencontrer »
      {
        key: "teamSelectionQueue",
        href: "/files/selections-equipe",
        adminOnly: false,
        group: "campaigns",
      },
    ],
  },
  {
    key: "accounts",
    sections: [
      { key: "signups", href: "/inscrits", adminOnly: false },
      { key: "memberInvitations", href: "/invitations", adminOnly: false },
    ],
  },
  {
    key: "creatorSearch",
    // the identified search and the compatible creators of a campaign (10 §H; 17b §3.3; L3G-12)
    sections: [
      {
        key: "identifiedSearch",
        href: "/createurs/recherche",
        adminOnly: false,
      },
    ],
  },
  { key: "deals", sections: [] }, // Lot 5
  { key: "alerts", sections: [] },
  {
    key: "admin",
    sections: [
      { key: "dualControl", href: "/double-validation", adminOnly: true },
      { key: "internalAccounts", href: "/comptes-internes", adminOnly: true },
      { key: "apollo", href: "/reglages/apollo", adminOnly: true },
      // the settings of the creator search, read and requested by an administrator (10 RG2; L3G-13)
      { key: "searchSettings", href: "/reglages/recherche", adminOnly: true },
      // read by an agent through the brand decision screen (06 RG52), written by an administrator (RG101)
      {
        key: "registrySources",
        href: "/reglages/sources-registre",
        adminOnly: true,
      },
      { key: "health", href: "/sante-technique", adminOnly: true },
    ],
  },
];

/** An entry as a role sees it: its link opens its first screen; its screens, in order. */
export type NavItem = { key: RailKey; href: string; sections: Section[] };

/** The entries `role` sees, in the order of 17b §1.2: those holding a screen open to the role. */
export function navItemsOf(
  role: InternalRole,
  entries: readonly RailEntry[] = RAIL_ENTRIES,
): NavItem[] {
  return entries.flatMap(({ key, sections }) => {
    const open = sections.filter(
      (section) => !section.adminOnly || role === "admin",
    );
    const first = open[0];
    return first === undefined
      ? []
      : [{ key, href: first.href, sections: open }];
  });
}

/** Whether `pathname` is `href` or one of its pages (`/inscrits/⟨id⟩`), never a mere prefix. */
function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export type ActivePlace = { entry: RailKey; section: SectionKey };

/** The entry and the section a path belongs to; null for an unknown path. */
export function activePlaceOf(
  pathname: string,
  entries: readonly RailEntry[] = RAIL_ENTRIES,
): ActivePlace | null {
  for (const { key, sections } of entries) {
    const section = sections.find((item) => isUnder(pathname, item.href));
    if (section !== undefined) {
      return { entry: key, section: section.key };
    }
  }
  return null;
}

/** An entry of a single screen has no sub-menu (D74): its link is the screen. */
export function subEntriesOf(item: NavItem): Section[] {
  return item.sections.length < 2 ? [] : item.sections;
}

/**
 * The state of an entry's link (D74): "current" when the page is its one screen; "ancestor" when the
 * page is one of its sub-entries (the sub-entry carries `aria-current`); "idle" otherwise.
 */
export type EntryState = "current" | "ancestor" | "idle";

export function entryStateOf(
  item: NavItem,
  place: ActivePlace | null,
): EntryState {
  if (place?.entry !== item.key) {
    return "idle";
  }
  return subEntriesOf(item).length === 0 ? "current" : "ancestor";
}

/** The sub-entries of an entry by surtitle, in their order; `group` null for those that have none. */
export type SubGroup = { group: NavGroupKey | null; sections: Section[] };

/** Consecutive sections of one group under one surtitle; a group without a section is not there. */
export function subGroupsOf(sections: readonly Section[]): SubGroup[] {
  const groups: SubGroup[] = [];
  for (const section of sections) {
    const group = section.group ?? null;
    const last = groups.at(-1);
    if (last !== undefined && last.group === group) {
      last.sections.push(section);
    } else {
      groups.push({ group, sections: [section] });
    }
  }
  return groups;
}

/** What a queue holds, as served: entries to handle, and those past their deadline (02c C57). */
export type QueueCount = { count: number; late: number };

/** By the sub-entry of the queue. Absent while no read serves every queue at once (RUD-01). */
export type QueueCounters = Readonly<Partial<Record<SectionKey, QueueCount>>>;

/**
 * The figures of an entry's own line: the sum over the sub-entries the role sees (E04.1-CA06), null
 * while none is served, so that no zero is ever made up.
 */
export function entryCountOf(
  item: NavItem,
  counters: QueueCounters,
): QueueCount | null {
  const served = item.sections.flatMap((section) => {
    const figures = counters[section.key];
    return figures === undefined ? [] : [figures];
  });
  return served.length === 0
    ? null
    : served.reduce(
        (total, figures) => ({
          count: total.count + figures.count,
          late: total.late + figures.late,
        }),
        { count: 0, late: 0 },
      );
}

/**
 * One step of the breadcrumb, "⟨entry⟩ › ⟨screen⟩": the label is that of an entry or of a screen in
 * `messages.nav`; no `href` for the page itself.
 */
export type BoCrumb = { label: RailKey | SectionKey; href: string | null };

/**
 * The breadcrumb of a path (17b §1.7): the entry opens its first screen; the screen is a link from
 * one of its pages (a record) and plain text on itself. None on the dashboard, on an unknown path,
 * nor on a screen the role does not see (CA63).
 */
export function crumbsOf(
  pathname: string,
  items: readonly NavItem[],
): BoCrumb[] {
  const place = activePlaceOf(pathname);
  if (place === null || place.section === "home") {
    return [];
  }
  const item = items.find((candidate) => candidate.key === place.entry);
  const section = item?.sections.find(
    (candidate) => candidate.key === place.section,
  );
  if (item === undefined || section === undefined) {
    return [];
  }
  return [
    { label: item.key, href: item.href },
    {
      label: section.key,
      href: pathname === section.href ? null : section.href,
    },
  ];
}

/** An entry that `g` then its number reaches: the number of 17b §1.2, whatever the role sees. */
export type GoTarget = { number: number; key: RailKey; href: string };

export function goTargetsOf(items: readonly NavItem[]): GoTarget[] {
  return items.map(({ key, href }) => ({
    number: RAIL_ENTRIES.findIndex((entry) => entry.key === key) + 1,
    key,
    href,
  }));
}

/** How long a `g` waits for its number (E04 §5). */
export const GO_WINDOW_MS = 1200;

export type GoKeyFacts = {
  key: string;
  /** The physical key: a French keyboard types no digit on its top row without Shift. */
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** The key is typed in a field, a list or an editable text, or while a dialog is open. */
  busy: boolean;
};

/** `armedAt`: when the pending `g` was typed; `number`: the entry asked for, if any. */
export type GoStep = { armedAt: number | null; number: number | null };

/** Pressed on the way to a digit: they keep a pending `g`. */
const HELD_KEYS: readonly string[] = ["Shift", "CapsLock", "NumLock"];

/** One key of "g then 1…7" (17b §1.7, §4.11): pure, the time of the key given. */
export function goStep(
  armedAt: number | null,
  facts: GoKeyFacts,
  now: number,
): GoStep {
  if (HELD_KEYS.includes(facts.key)) {
    return { armedAt, number: null };
  }
  if (facts.ctrlKey || facts.metaKey || facts.altKey || facts.busy) {
    return { armedAt: null, number: null };
  }
  if (armedAt !== null && now - armedAt <= GO_WINDOW_MS) {
    const digit =
      /^[1-7]$/.exec(facts.key)?.[0] ?? /^Digit([1-7])$/.exec(facts.code)?.[1];
    if (digit !== undefined) {
      return { armedAt: null, number: Number(digit) };
    }
  }
  return { armedAt: facts.key === "g" ? now : null, number: null };
}
