// The main navigation of the backoffice (docs/mvp/17b §1.2, §1.7; 02 §21.5 point 8; D74, D109; sn-fiche
// "Poste de travail"): the seven entries of the rail in their fixed order, the screens each one
// holds as its sub-entries, which entries a role sees, which entry and screen an address belongs to,
// the figures of the rail and the keys of « g then a letter ».
// Pure functions, tested alone (tests/bo-nav.test.ts); BoNav.tsx only draws them.
import type { BackofficeMeResponse } from "@influx/contracts/backoffice-auth";
import type {
  OverviewQueueCode,
  QueueOverviewResponse,
} from "@influx/contracts/backoffice-queues";

export type InternalRole = BackofficeMeResponse["role"];

/** The seven entries of 17b §1.2, in its order. */
export type RailKey =
  | "dashboard"
  | "queues"
  | "conversations"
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
  | "introductionQueue"
  | "reportsQueue"
  | "documentsQueue"
  | "detectionsQueue"
  | "directQueue"
  | "eventAlerts"
  | "agentConversations"
  | "readingLog"
  | "syncFailures"
  | "signups"
  | "memberInvitations"
  | "identifiedSearch"
  | "dualControl"
  | "internalAccounts"
  | "apollo"
  | "searchSettings"
  | "registrySources"
  | "health";

/** The surtitles of the queues under Files (17b §1.3, D109), in the order of the rail. */
export type NavGroupKey =
  | "profiles"
  | "verifications"
  | "campaigns"
  | "matching"
  | "operations"
  | "controls";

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
      // queue 9, the requests for a selection by the team (10 RG61; 15 RG26; 17b §1.7; L3G-13)
      {
        key: "teamSelectionQueue",
        href: "/files/selections-equipe",
        adminOnly: false,
        group: "campaigns",
      },
      // queue 8, the introductions to review (11 RG88; 13 RG27; 17b §2.2; L4C-04)
      {
        key: "introductionQueue",
        href: "/files/mises-en-relation",
        adminOnly: false,
        group: "matching",
      },
      // queue 10, the reports of a thread or of a message (12 RG79 to RG85; 15 file 10; 17b §2.7; L4H-09)
      {
        key: "reportsQueue",
        href: "/files/signalements",
        adminOnly: false,
        group: "matching",
      },
      // queue 11, the documents of a thread to review (12 RG65 to RG75; 15 file 11; 17b §2.8; L4I-06)
      {
        key: "documentsQueue",
        href: "/files/documents",
        adminOnly: false,
        group: "matching",
      },
      // the detections of a contact to classify (12 RG50; l4h/modele.md §3; L4H-10)
      {
        key: "detectionsQueue",
        href: "/files/detections",
        adminOnly: false,
        group: "matching",
      },
      // the direct exchanges of the members that no commercial owns (12 RG147 to RG152; l4j/modele.md §2; L4J-09)
      {
        key: "directQueue",
        href: "/files/messages-sans-commercial",
        adminOnly: false,
        group: "matching",
      },
      // the failed synchronisations, a queue of their own (E21.1; RUK F0 1)
      {
        key: "syncFailures",
        href: "/files/echecs-synchronisation",
        adminOnly: false,
        group: "operations",
      },
      {
        key: "dualControl",
        href: "/double-validation",
        adminOnly: true,
        group: "controls",
      },
    ],
  },
  {
    // « Conversations » (17b §1.2 entry 2 bis; D112): the conversations the agent takes part in; `g` then `m`
    key: "conversations",
    sections: [
      { key: "agentConversations", href: "/conversations", adminOnly: false },
      // the journal of the reads (17b §3.4.d; 12 RG58 to RG61): an administrator reads all of it and the X4 ranking, an
      // agent his own lines (the API decides); here, not under Administration, which an agent does not see (CA63)
      { key: "readingLog", href: "/registre/lectures", adminOnly: false },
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
  {
    // the event alerts: AL9, AL11, the blocks (15 RG64, RG69; l4h/modele.md §4, §8; L4H-10)
    key: "alerts",
    sections: [{ key: "eventAlerts", href: "/alertes", adminOnly: false }],
  },
  {
    key: "admin",
    sections: [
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

/**
 * The views a phone shows (D58, P13, 17b §1.7; L4K-B): the paths that are mounted in a window too small, whatever
 * they hold; every other path keeps the screen « poste de travail ». Queue 8 and its entries, then the
 * conversations of the agent and their threads (`/conversations/⟨id⟩`, `/marque`, `/createur`). The one list, read by the shell (the guard, the
 * links of the band) and nowhere else.
 */
export const PHONE_VIEWS = [
  { key: "introductionQueue", href: "/files/mises-en-relation" },
  // the threads of the agent, a list then a thread, to read and to answer (L4K-09)
  { key: "conversations", href: "/conversations" },
] as const;

export type PhoneViewKey = (typeof PHONE_VIEWS)[number]["key"];

/** Whether a path is one of the views of a phone: the page or one of its entries, never a mere prefix. */
export function phonePathOf(pathname: string): boolean {
  return PHONE_VIEWS.some(({ href }) => isUnder(pathname, href));
}

/** The view a phone path belongs to; null for any other path. */
export function phoneViewOf(pathname: string): PhoneViewKey | null {
  return PHONE_VIEWS.find(({ href }) => isUnder(pathname, href))?.key ?? null;
}

export type ActivePlace = { entry: RailKey; section: SectionKey };

/** The entry and the section an address belongs to; null for an unknown path. */
export function activePlaceOf(
  pathname: string,
  entries: readonly RailEntry[] = RAIL_ENTRIES,
): ActivePlace | null {
  for (const { key, sections } of entries) {
    const section = sections.find(({ href }) => isUnder(pathname, href));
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
 * The sub-entries an entry shows: those of the active entry (D74), and those of « Files » on the
 * dashboard too (F0 1, D109).
 */
export function openSubEntriesOf(
  item: NavItem,
  place: ActivePlace | null,
): Section[] {
  const open =
    place?.entry === item.key ||
    (item.key === "queues" && place?.section === "home");
  return open ? subEntriesOf(item) : [];
}

/**
 * The state of an entry's link (D74): "current" when the page is its one screen; "ancestor" when the
 * page is one of its sub-entries (the sub-entry carries `aria-current`), or when its sub-entries are
 * shown from the dashboard; "idle" otherwise.
 */
export type EntryState = "current" | "ancestor" | "idle";

export function entryStateOf(
  item: NavItem,
  place: ActivePlace | null,
): EntryState {
  if (openSubEntriesOf(item, place).length > 0) {
    return "ancestor";
  }
  return place?.entry === item.key ? "current" : "idle";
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

/** What a line of the rail counts, as served: its entries, and those past their deadline if it says so. */
export type QueueCount = { count: number; late: number | null };

/** The figures of the rail: the line of « Files », then one by sub-entry that is served. */
export type QueueCounters = Readonly<{
  total: QueueCount;
  sections: Readonly<Partial<Record<SectionKey, QueueCount>>>;
}>;

/** The queues of the overview that have a screen of the rail: the nine of them, queue 8 since L4C-04. */
export type RailQueueCode = OverviewQueueCode;

/** The sub-entry of each queue of the overview (15 RG29). */
const OVERVIEW_SECTIONS: Readonly<Record<RailQueueCode, SectionKey>> = {
  profiles_advertiser: "brandReviewQueue",
  profiles_creator: "creatorReviewQueue",
  portfolio_moderation: "portfolioQueue",
  verification_creators: "verificationCreators",
  verification_brands: "verificationBrands",
  verification_disputes: "verificationDisputes",
  identity_change_review: "identifierChanges",
  campaigns: "campaignReviewQueue",
  team_selection: "teamSelectionQueue",
  introductions: "introductionQueue",
};

/** A queue of the overview with a screen of the rail. */
export function isRailQueue(queue: OverviewQueueCode): queue is RailQueueCode {
  return Object.hasOwn(OVERVIEW_SECTIONS, queue);
}

/** The sub-entry of a queue of the overview. */
export function sectionOfQueue(queue: RailQueueCode): SectionKey {
  return OVERVIEW_SECTIONS[queue];
}

/** The address of a screen of the rail. */
export function hrefOfSection(
  key: SectionKey,
  entries: readonly RailEntry[] = RAIL_ENTRIES,
): string {
  const section = entries
    .flatMap((entry) => entry.sections)
    .find((candidate) => candidate.key === key);
  if (section === undefined) {
    throw new Error(`No address for the section ${key}`);
  }
  return section.href;
}

/** The address of one entry of a queue: its decision screen. */
export function entryHrefOf(queue: OverviewQueueCode, entryId: string): string {
  if (!isRailQueue(queue)) return "/";
  return `${hrefOfSection(sectionOfQueue(queue))}/${entryId}`;
}

/** The pairs of the two destinations: the one sum of the synchronisation, the failures or the normal cases (RG100). */
export function pairCountOf(pairs: { brevo: number; apollo: number }): number {
  return pairs.brevo + pairs.apollo;
}

/**
 * The figures of the rail from GET /v1/bo/queues/overview. « Files » is the served total, never a sum
 * made here; the failures are the pairs in failure of Brevo and of Apollo, the one sum, in the rule of
 * that total (05 RG100); the actions awaiting are absent when the answer says nothing of them (CA63).
 */
export function railCountersOf(
  overview: QueueOverviewResponse,
  documents: { pending: number; overdue: number } | null = null,
): QueueCounters {
  const sections: Partial<Record<SectionKey, QueueCount>> = {};
  for (const { queue, pending, overdue } of overview.queues) {
    if (isRailQueue(queue)) {
      sections[OVERVIEW_SECTIONS[queue]] = { count: pending, late: overdue };
    }
  }
  sections.syncFailures = {
    count: pairCountOf(overview.syncFailures),
    late: null,
  };
  // queue 11 is not in the overview: its own figures, read beside it (L4I-06); « Files » is not summed here
  if (documents !== null) {
    sections.documentsQueue = {
      count: documents.pending,
      late: documents.overdue,
    };
  }
  if (overview.dualControl !== null) {
    sections.dualControl = { count: overview.dualControl.pending, late: null };
  }
  return {
    total: {
      count: overview.totals.pending,
      late: overview.totals.overdue,
    },
    sections,
  };
}

/**
 * One step of the breadcrumb, "⟨entry⟩ › ⟨screen⟩ [› ⟨page⟩]": the label is that of an entry or of a
 * screen in `messages.nav`, or the text a page gives itself; no `href` for the page itself.
 */
export type BoCrumb =
  | { label: RailKey | SectionKey; href: string | null }
  | { text: string; href: string | null };

/**
 * The breadcrumb of an address (17b §1.7): the entry opens its first screen; the screen is a link from
 * one of its pages (a record) and plain text on itself. A page that names itself (`page`) adds its
 * text as the last step. None on the dashboard, on an unknown path, nor on a screen the role does not
 * see (CA63). A page that belongs to an object names it before itself (`parent`): the brand of a campaign.
 */
export function crumbsOf(
  pathname: string,
  items: readonly NavItem[],
  {
    page = null,
    parent = null,
  }: {
    page?: string | null;
    parent?: { text: string; href: string } | null;
  } = {},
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
  const own = pathname === section.href;
  return [
    { label: item.key, href: item.href },
    { label: section.key, href: own ? null : section.href },
    ...(page === null || parent === null ? [] : [parent]),
    ...(page === null ? [] : [{ text: page, href: null }]),
  ];
}

/** The letter that follows `g` for each entry (D109), whatever the role sees. */
export const RAIL_LETTERS: Readonly<Record<RailKey, string>> = {
  dashboard: "t",
  queues: "f",
  conversations: "m",
  accounts: "c",
  creatorSearch: "s",
  deals: "d",
  alerts: "e",
  admin: "a",
};

/** An entry that `g` then its letter reaches. */
export type GoTarget = { letter: string; key: RailKey; href: string };

export function goTargetsOf(items: readonly NavItem[]): GoTarget[] {
  return items.map(({ key, href }) => ({
    letter: RAIL_LETTERS[key],
    key,
    href,
  }));
}

/** How long a `g` waits for its letter (E04 §5). */
export const GO_WINDOW_MS = 1200;

export type GoKeyFacts = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** The key is typed in a field, a list or an editable text, or while a dialog is open. */
  busy: boolean;
};

/** `armedAt`: when the pending `g` was typed; `letter`: the entry asked for, if any. */
export type GoStep = { armedAt: number | null; letter: string | null };

/** Pressed on the way to a letter: they keep a pending `g`. */
const HELD_KEYS: readonly string[] = ["Shift", "CapsLock", "NumLock"];

/** One key of "g then a letter" (17b §1.7, §4.11): pure, the time of the key given. */
export function goStep(
  armedAt: number | null,
  facts: GoKeyFacts,
  now: number,
): GoStep {
  if (HELD_KEYS.includes(facts.key)) {
    return { armedAt, letter: null };
  }
  if (facts.ctrlKey || facts.metaKey || facts.altKey || facts.busy) {
    return { armedAt: null, letter: null };
  }
  const typed = facts.key.toLowerCase();
  if (
    armedAt !== null &&
    now - armedAt <= GO_WINDOW_MS &&
    Object.values(RAIL_LETTERS).includes(typed)
  ) {
    return { armedAt: null, letter: typed };
  }
  return { armedAt: typed === "g" ? now : null, letter: null };
}
