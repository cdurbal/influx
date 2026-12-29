// The navigation rules of the backoffice shell (docs/mvp/18 §12.1 TD2.7, TD2.8; 17b §1.2, §1.7;
// 05 CA63; D74, sn-fiche TN3): pure functions of src/components/bo-nav.ts, without a browser.
import { describe, expect, it } from "vitest";
import type { QueueOverviewResponse } from "@influx/contracts/backoffice-queues";
import { OVERVIEW_QUEUE_CODES } from "@influx/contracts/backoffice-queues";
import {
  activePlaceOf,
  crumbsOf,
  entryStateOf,
  GO_WINDOW_MS,
  goStep,
  goTargetsOf,
  navItemsOf,
  openSubEntriesOf,
  RAIL_ENTRIES,
  RAIL_LETTERS,
  railCountersOf,
  subEntriesOf,
  subGroupsOf,
  type GoKeyFacts,
  type NavItem,
  type RailEntry,
  type RailKey,
} from "../src/components/bo-nav";
import { messages } from "../src/messages/fr";

/** The entries of 17b §1.2, in its order; « Conversations » sits after the files (L4G-07). */
const ORDER: readonly RailKey[] = [
  "dashboard",
  "queues",
  "conversations",
  "accounts",
  "creatorSearch",
  "deals",
  "alerts",
  "admin",
];

/** Every entry with a screen, the template's full case (17b §1.7: designed and tested for seven). */
const SEVEN: readonly RailEntry[] = ORDER.map((key, index) => ({
  key,
  sections: [
    {
      key: "home",
      href: `/entry-${String(index + 1)}`,
      adminOnly: key === "admin",
    },
  ],
}));

describe("TD2.7: the entries of a role (17b §1.2, CA63)", () => {
  it("declares the entries of 17b §1.2 in their fixed order", () => {
    expect(RAIL_ENTRIES.map((entry) => entry.key)).toEqual(ORDER);
  });

  it("gives an agent no administration entry, today and with every screen shipped", () => {
    expect(navItemsOf("agent").map((item) => item.key)).toEqual([
      "dashboard",
      "queues",
      "conversations",
      "accounts",
      "creatorSearch",
      "alerts",
    ]);
    expect(navItemsOf("agent", SEVEN).map((item) => item.key)).not.toContain(
      "admin",
    );
    expect(
      navItemsOf("agent").flatMap((item) => item.sections),
    ).not.toContainEqual(expect.objectContaining({ adminOnly: true }));
  });

  it("gives an admin every entry that holds a screen, in order: all of them once all are shipped", () => {
    expect(navItemsOf("admin").map((item) => item.key)).toEqual([
      "dashboard",
      "queues",
      "conversations",
      "accounts",
      "creatorSearch",
      "alerts",
      "admin",
    ]);
    expect(navItemsOf("admin", SEVEN).map((item) => item.key)).toEqual(ORDER);
  });

  it("opens each entry on its first screen and keeps its screens in order", () => {
    const admin = navItemsOf("admin");
    expect(admin.map((item) => item.href)).toEqual([
      "/accueil",
      "/files/profils-marque",
      "/conversations",
      "/inscrits",
      "/createurs/recherche",
      "/alertes",
      "/comptes-internes",
    ]);
    expect(admin[6]?.sections.map((section) => section.key)).toEqual([
      "internalAccounts",
      "apollo",
      "searchSettings",
      "registrySources",
      "health",
    ]);
  });

  it("labels every entry and every screen it can show", () => {
    for (const item of navItemsOf("admin")) {
      expect(messages.nav[item.key]).not.toBe("");
      for (const section of item.sections) {
        expect(messages.nav[section.key]).not.toBe("");
      }
    }
  });
});

describe("TD2.8: the active entry of each address (17b §1.7)", () => {
  const cases: readonly [string, RailKey, string][] = [
    ["/accueil", "dashboard", "home"],
    ["/files/profils-marque", "queues", "brandReviewQueue"],
    [
      "/files/profils-marque/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "brandReviewQueue",
    ],
    ["/files/profils-createur", "queues", "creatorReviewQueue"],
    [
      "/files/profils-createur/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "creatorReviewQueue",
    ],
    ["/files/visuels", "queues", "portfolioQueue"],
    [
      "/files/visuels/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "portfolioQueue",
    ],
    ["/files/verifications-createurs", "queues", "verificationCreators"],
    [
      "/files/verifications-createurs/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "verificationCreators",
    ],
    ["/files/verifications-marques", "queues", "verificationBrands"],
    ["/files/campagnes", "queues", "campaignReviewQueue"],
    [
      "/files/campagnes/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "campaignReviewQueue",
    ],
    ["/files/contestations", "queues", "verificationDisputes"],
    [
      "/files/contestations/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "verificationDisputes",
    ],
    ["/files/identifiants-modifies", "queues", "identifierChanges"],
    ["/conversations", "conversations", "agentConversations"],
    ["/conversations/abc/marque", "conversations", "agentConversations"],
    ["/inscrits", "accounts", "signups"],
    ["/inscrits/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22", "accounts", "signups"],
    [
      "/inscrits/campagnes/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "accounts",
      "signups",
    ],
    ["/invitations", "accounts", "memberInvitations"],
    ["/double-validation", "queues", "dualControl"],
    [
      "/double-validation/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "queues",
      "dualControl",
    ],
    ["/comptes-internes", "admin", "internalAccounts"],
    ["/reglages/apollo", "admin", "apollo"],
    ["/reglages/recherche", "admin", "searchSettings"],
    ["/files/selections-equipe", "queues", "teamSelectionQueue"],
    ["/files/mises-en-relation", "queues", "introductionQueue"],
    ["/files/mises-en-relation/abc", "queues", "introductionQueue"],
    ["/reglages/sources-registre", "admin", "registrySources"],
    ["/sante-technique", "admin", "health"],
    ["/files/detections", "queues", "detectionsQueue"],
    ["/files/messages-sans-commercial", "queues", "directQueue"],
    ["/alertes", "alerts", "eventAlerts"],
  ];

  for (const [pathname, entry, section] of cases) {
    it(`${pathname} → ${entry} › ${section}`, () => {
      expect(activePlaceOf(pathname)).toEqual({ entry, section });
    });
  }

  it("finds no entry for an unknown path nor for a mere prefix", () => {
    expect(activePlaceOf("/files")).toBeNull();
    expect(activePlaceOf("/files/profils-marquex")).toBeNull();
    expect(activePlaceOf("/")).toBeNull();
    expect(activePlaceOf("/absente")).toBeNull();
    expect(activePlaceOf("/inscritsx")).toBeNull();
    expect(activePlaceOf("/reglages")).toBeNull();
  });

  it("gives the queue of the failures to « Échecs de synchronisation », by its own path (E21.1-T03, RUK F0 1)", () => {
    expect(activePlaceOf("/files/echecs-synchronisation")).toEqual({
      entry: "queues",
      section: "syncFailures",
    });
    expect(activePlaceOf("/inscrits")).toEqual({
      entry: "accounts",
      section: "signups",
    });
  });
});

describe("TN3: the screens of an entry as its sub-entries in the rail (D74)", () => {
  function itemOf(key: RailKey): NavItem {
    const item = navItemsOf("admin").find((entry) => entry.key === key);
    if (item === undefined) {
      throw new Error(`no ${key} entry`);
    }
    return item;
  }

  it("exposes no sub-menu for an entry of a single screen", () => {
    expect(subEntriesOf(itemOf("dashboard"))).toEqual([]);
    for (const item of navItemsOf("admin", SEVEN)) {
      expect(subEntriesOf(item), item.key).toEqual([]);
    }
  });

  it("gives Files its screens in order, the nine queues, then the failures and the actions awaiting, the entry opening the first (L2E-21, L2G-15, L2G-16, D109)", () => {
    const queues = itemOf("queues");
    expect(subEntriesOf(queues).map((section) => section.key)).toEqual([
      "brandReviewQueue",
      "creatorReviewQueue",
      "portfolioQueue",
      "verificationCreators",
      "verificationBrands",
      "verificationDisputes",
      "identifierChanges",
      "campaignReviewQueue",
      "teamSelectionQueue",
      "introductionQueue",
      "reportsQueue",
      "documentsQueue",
      "detectionsQueue",
      "directQueue",
      "syncFailures",
      "dualControl",
    ]);
    expect(queues.href).toBe("/files/profils-marque");
    expect(subEntriesOf(queues).map((section) => section.href)).toEqual([
      "/files/profils-marque",
      "/files/profils-createur",
      "/files/visuels",
      "/files/verifications-createurs",
      "/files/verifications-marques",
      "/files/contestations",
      "/files/identifiants-modifies",
      "/files/campagnes",
      "/files/selections-equipe",
      "/files/mises-en-relation",
      "/files/signalements",
      "/files/documents",
      "/files/detections",
      "/files/messages-sans-commercial",
      "/files/echecs-synchronisation",
      "/double-validation",
    ]);
  });

  it("gives Comptes and Administration their screens in order, the entry opening the first", () => {
    const accounts = itemOf("accounts");
    expect(subEntriesOf(accounts).map((section) => section.key)).toEqual([
      "signups",
      "memberInvitations",
    ]);
    expect(accounts.href).toBe(subEntriesOf(accounts)[0]?.href);
    const admin = itemOf("admin");
    expect(subEntriesOf(admin).map((section) => section.key)).toEqual([
      "internalAccounts",
      "apollo",
      "searchSettings",
      "registrySources",
      "health",
    ]);
    expect(admin.href).toBe(subEntriesOf(admin)[0]?.href);
  });

  it("makes Inscrits the current sub-entry of a record, its entry an ancestor", () => {
    const place = activePlaceOf(
      "/inscrits/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
    );
    expect(place).toEqual({ entry: "accounts", section: "signups" });
    expect(entryStateOf(itemOf("accounts"), place)).toBe("ancestor");
    expect(entryStateOf(itemOf("admin"), place)).toBe("idle");
  });

  it("makes the entry of a single screen current on that screen, and nothing current elsewhere", () => {
    const home = activePlaceOf("/accueil");
    expect(entryStateOf(itemOf("dashboard"), home)).toBe("current");
    expect(entryStateOf(itemOf("accounts"), home)).toBe("idle");
    for (const item of navItemsOf("admin")) {
      expect(entryStateOf(item, null), item.key).toBe("idle");
    }
  });

  it("shows the sub-entries of the active entry, and those of « Files » on the dashboard too (F0 1)", () => {
    const home = activePlaceOf("/accueil");
    const keys = (key: RailKey, pathname: string) =>
      openSubEntriesOf(itemOf(key), activePlaceOf(pathname)).length;
    expect(keys("queues", "/accueil")).toBeGreaterThan(0);
    expect(keys("accounts", "/accueil")).toBe(0);
    expect(keys("admin", "/accueil")).toBe(0);
    expect(keys("queues", "/inscrits")).toBe(0);
    expect(keys("accounts", "/inscrits")).toBeGreaterThan(0);
    expect(keys("queues", "/files/visuels")).toBeGreaterThan(0);
    expect(entryStateOf(itemOf("queues"), home)).toBe("ancestor");
  });

  it("leaves an agent no Administration entry, hence none of its sub-entries, nor « Actions à valider » (CA63)", () => {
    const agent = navItemsOf("agent");
    expect(agent.map((item) => item.key)).not.toContain("admin");
    expect(agent.flatMap(subEntriesOf).map((section) => section.key)).toEqual([
      "brandReviewQueue",
      "creatorReviewQueue",
      "portfolioQueue",
      "verificationCreators",
      "verificationBrands",
      "verificationDisputes",
      "identifierChanges",
      "campaignReviewQueue",
      "teamSelectionQueue",
      "introductionQueue",
      "reportsQueue",
      "documentsQueue",
      "detectionsQueue",
      "directQueue",
      "syncFailures",
      "agentConversations",
      "readingLog",
      "signups",
      "memberInvitations",
    ]);
  });
});

describe("RUC-T4, E04.1-T01: the breadcrumb, `g` then a letter, the surtitles and the figures of the shell (17b §1.7, D109)", () => {
  it("gives every screen but the dashboard « entry › screen », the screen a link from its records only; none on a screen the role does not see (E04.1-CA11, E16.1-CA01, CA63)", () => {
    const admin = navItemsOf("admin");
    expect(crumbsOf("/accueil", admin)).toEqual([]);
    expect(crumbsOf("/absente", admin)).toEqual([]);
    expect(crumbsOf("/inscrits", admin)).toEqual([
      { label: "accounts", href: "/inscrits" },
      { label: "signups", href: null },
    ]);
    expect(crumbsOf("/files/campagnes/7f1c3c1e", admin)).toEqual([
      { label: "queues", href: "/files/profils-marque" },
      { label: "campaignReviewQueue", href: "/files/campagnes" },
    ]);
    for (const item of admin) {
      for (const section of item.sections) {
        expect(crumbsOf(section.href, admin), section.key).toHaveLength(
          section.key === "home" ? 0 : 2,
        );
      }
    }
    expect(crumbsOf("/reglages/apollo", navItemsOf("agent"))).toEqual([]);
    expect(crumbsOf("/double-validation", navItemsOf("agent"))).toEqual([]);
  });

  it("writes « Files › Échecs de synchronisation » on their queue, and the text a page gives itself as a third step (D109, E05.1-CA01)", () => {
    const admin = navItemsOf("admin");
    expect(crumbsOf("/files/echecs-synchronisation", admin)).toEqual([
      { label: "queues", href: "/files/profils-marque" },
      { label: "syncFailures", href: null },
    ]);
    expect(
      crumbsOf("/files/profils-marque/7f1c3c1e", admin, { page: "Terre" }),
    ).toEqual([
      { label: "queues", href: "/files/profils-marque" },
      { label: "brandReviewQueue", href: "/files/profils-marque" },
      { text: "Terre", href: null },
    ]);
    expect(crumbsOf("/accueil", admin, { page: "Terre" })).toEqual([]);
  });

  it("E17.1-CA01: names the brand of a campaign before its title, as a link, once the page names itself", () => {
    const admin = navItemsOf("admin");
    const parent = { text: "Terre & Thé", href: "/inscrits/a1" };
    expect(
      crumbsOf("/inscrits/campagnes/c1", admin, { page: "Infusion", parent }),
    ).toEqual([
      { label: "accounts", href: "/inscrits" },
      { label: "signups", href: "/inscrits" },
      parent,
      { text: "Infusion", href: null },
    ]);
    expect(crumbsOf("/inscrits/campagnes/c1", admin, { parent })).toHaveLength(
      2,
    );
  });

  it("goes to the entry whose letter follows `g` within the window, never from a field, a dialog nor with a modifier", () => {
    expect(goTargetsOf(navItemsOf("agent")).map((t) => t.letter)).toEqual([
      "t",
      "f",
      "m",
      "c",
      "s",
      "e",
    ]);
    expect(goTargetsOf(navItemsOf("admin"))).toEqual(
      navItemsOf("admin").map(({ key, href }) => ({
        key,
        href,
        letter: RAIL_LETTERS[key],
      })),
    );
    expect(goTargetsOf(navItemsOf("admin")).at(-1)?.letter).toBe("a");
    // no letter is that of a screen (decision: v, r, l, i; lists: j, k)
    const letters = Object.values(RAIL_LETTERS);
    expect(new Set(letters).size).toBe(letters.length);
    for (const screen of ["v", "r", "l", "i", "j", "k", "g"]) {
      expect(letters).not.toContain(screen);
    }
    const key = (value: string, more: Partial<GoKeyFacts> = {}) => ({
      key: value,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      busy: false,
      ...more,
    });
    const armed = goStep(null, key("g"), 100);
    expect(armed).toEqual({ armedAt: 100, letter: null });
    expect(goStep(armed.armedAt, key("f"), 100 + GO_WINDOW_MS)).toEqual({
      armedAt: null,
      letter: "f",
    });
    // Shift on the way keeps the pending `g`; a capital reads as its letter
    expect(goStep(100, key("Shift"), 200)).toEqual(armed);
    expect(goStep(100, key("C"), 200).letter).toBe("c");
    expect(goStep(100, key("f"), 101 + GO_WINDOW_MS).letter).toBeNull();
    expect(goStep(null, key("f"), 200).letter).toBeNull();
    // the numbers of the former shortcut reach nothing
    for (const other of ["1", "3", "7", "j", "?"]) {
      expect(goStep(100, key(other), 200).letter, other).toBeNull();
    }
    for (const refused of [
      { busy: true },
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
    ]) {
      expect(goStep(null, key("g", refused), 100).armedAt).toBeNull();
      expect(goStep(100, key("f", refused), 200)).toEqual({
        armedAt: null,
        letter: null,
      });
    }
  });

  it("puts the queues under six surtitles in the order of the rail, the last for an admin alone (D109)", () => {
    const groupsOf = (role: "agent" | "admin") => {
      const queues = navItemsOf(role).find((item) => item.key === "queues");
      if (queues === undefined) {
        throw new Error("no queues entry");
      }
      const groups = subGroupsOf(queues.sections);
      expect(groups.flatMap((g) => g.sections)).toEqual(queues.sections);
      return groups.map((g) => [g.group, g.sections.length]);
    };
    expect(groupsOf("admin")).toEqual([
      ["profiles", 3],
      ["verifications", 4],
      ["campaigns", 2],
      ["matching", 5],
      ["operations", 1],
      ["controls", 1],
    ]);
    expect(groupsOf("agent")).toEqual(groupsOf("admin").slice(0, -1));
    expect(subGroupsOf([])).toEqual([]);
  });

  it("E04.1-CA06: reads the figures of the rail from the overview: the served total for « Files », the failures of Brevo and Apollo together, no actions for an agent (RUD-01, 05 RG100)", () => {
    const overview: QueueOverviewResponse = {
      asOf: "2026-12-14T09:41:00.000Z",
      queues: OVERVIEW_QUEUE_CODES.map((queue, at) => ({
        queue,
        pending: at,
        oldestCreatedAt: null,
        overdue: at === 0 ? 1 : 0,
        unclaimed: at,
        lastDecidedAt: null,
        policy: {
          decisionMinutes: 480,
          claimTargetMinutes: 240,
          escalateAfterMinutes: null,
          businessHours: true,
        },
      })),
      syncFailures: { brevo: 2, apollo: 1, oldestAt: null },
      dualControl: { pending: 2, oldestRequestedAt: null },
      totals: { pending: 46, overdue: 4 },
    };
    const figures = railCountersOf(overview);
    // the served total, never a sum made here
    expect(figures.total).toEqual({ count: 46, late: 4 });
    const queues = navItemsOf("admin").find((item) => item.key === "queues");
    expect(Object.keys(figures.sections).sort()).toEqual(
      (queues?.sections.map((section) => section.key) ?? [])
        // the overview serves no figure for queues 10, 11 and 16 nor for the detections: the screens count their own rows
        // (L4H-09, L4H-10); queue 11 is read beside the overview and given to the rail (L4I-06, tested below)
        .filter(
          (key) =>
            key !== "reportsQueue" &&
            key !== "documentsQueue" &&
            key !== "detectionsQueue" &&
            key !== "directQueue",
        )
        .sort(),
    );
    expect(figures.sections.brandReviewQueue).toEqual({ count: 0, late: 1 });
    expect(figures.sections.teamSelectionQueue).toEqual({ count: 8, late: 0 });
    expect(figures.sections.syncFailures).toEqual({ count: 3, late: null });
    expect(figures.sections.dualControl).toEqual({ count: 2, late: null });
    const agent = railCountersOf({
      ...overview,
      queues: overview.queues.slice(0, 1),
      dualControl: null,
    });
    expect(agent.sections).not.toHaveProperty("dualControl");
    // a queue the answer does not serve gets no figure, never a made-up zero
    expect(agent.sections).not.toHaveProperty("portfolioQueue");
  });

  it("gives queue 11 its figure from its own read, beside the overview, and none when that read gave nothing (L4I-06)", () => {
    const overview = {
      asOf: "2026-03-02T10:00:00.000Z",
      queues: [],
      syncFailures: { brevo: 0, apollo: 0 },
      dualControl: null,
      totals: { pending: 5, overdue: 1 },
    } as unknown as Parameters<typeof railCountersOf>[0];
    expect(
      railCountersOf(overview, { pending: 3, overdue: 1 }).sections
        .documentsQueue,
    ).toEqual({ count: 3, late: 1 });
    expect(railCountersOf(overview, null).sections).not.toHaveProperty(
      "documentsQueue",
    );
    // « Files » stays the served total: nothing of queue 11 is added to it here
    expect(railCountersOf(overview, { pending: 3, overdue: 1 }).total).toEqual({
      count: 5,
      late: 1,
    });
  });
});
