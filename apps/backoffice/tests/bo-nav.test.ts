// The navigation rules of the backoffice shell (docs/mvp/18 §12.1 TD2.7, TD2.8; 17b §1.2, §1.7;
// 05 CA63; D74, sn-fiche TN3): pure functions of src/components/bo-nav.ts, without a browser.
import { describe, expect, it } from "vitest";
import {
  activePlaceOf,
  crumbsOf,
  entryCountOf,
  entryStateOf,
  GO_WINDOW_MS,
  goStep,
  goTargetsOf,
  navItemsOf,
  RAIL_ENTRIES,
  subEntriesOf,
  subGroupsOf,
  type GoKeyFacts,
  type NavItem,
  type RailEntry,
  type RailKey,
} from "../src/components/bo-nav";
import { messages } from "../src/messages/fr";

/** The seven entries of 17b §1.2, in its order. */
const ORDER: readonly RailKey[] = [
  "dashboard",
  "queues",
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
  it("declares the seven entries of 17b §1.2 in their fixed order", () => {
    expect(RAIL_ENTRIES.map((entry) => entry.key)).toEqual(ORDER);
  });

  it("gives an agent no administration entry, today and with every screen shipped", () => {
    expect(navItemsOf("agent").map((item) => item.key)).toEqual([
      "dashboard",
      "queues",
      "accounts",
      "creatorSearch",
    ]);
    expect(navItemsOf("agent", SEVEN).map((item) => item.key)).not.toContain(
      "admin",
    );
    expect(
      navItemsOf("agent").flatMap((item) => item.sections),
    ).not.toContainEqual(expect.objectContaining({ adminOnly: true }));
  });

  it("gives an admin every entry that holds a screen, in order: seven once all are shipped", () => {
    expect(navItemsOf("admin").map((item) => item.key)).toEqual([
      "dashboard",
      "queues",
      "accounts",
      "creatorSearch",
      "admin",
    ]);
    expect(navItemsOf("admin", SEVEN).map((item) => item.key)).toEqual(ORDER);
  });

  it("opens each entry on its first screen and keeps its screens in order", () => {
    const admin = navItemsOf("admin");
    expect(admin.map((item) => item.href)).toEqual([
      "/accueil",
      "/files/profils-marque",
      "/inscrits",
      "/createurs/recherche",
      "/double-validation",
    ]);
    expect(admin[4]?.sections.map((section) => section.key)).toEqual([
      "dualControl",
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
    ["/inscrits", "accounts", "signups"],
    ["/inscrits/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22", "accounts", "signups"],
    [
      "/inscrits/campagnes/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "accounts",
      "signups",
    ],
    ["/invitations", "accounts", "memberInvitations"],
    ["/double-validation", "admin", "dualControl"],
    [
      "/double-validation/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "admin",
      "dualControl",
    ],
    ["/comptes-internes", "admin", "internalAccounts"],
    ["/reglages/apollo", "admin", "apollo"],
    ["/reglages/recherche", "admin", "searchSettings"],
    ["/files/selections-equipe", "queues", "teamSelectionQueue"],
    ["/reglages/sources-registre", "admin", "registrySources"],
    ["/sante-technique", "admin", "health"],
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

  it("gives Files its screens in order, queues 1 to 3, the two views of queue 4, then queues 5 and 6, the entry opening the first (L2E-21, L2G-15, L2G-16)", () => {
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
      "dualControl",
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

  it("leaves an agent no Administration entry, hence none of its sub-entries (CA63)", () => {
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
      "signups",
      "memberInvitations",
    ]);
  });
});

describe("RUC-T4: the breadcrumb, `g` then 1…7, the surtitles and the figures of the shell (17b §1.7)", () => {
  it("gives every screen but the dashboard « entry › screen », the screen a link from its records only; none on a screen the role does not see (E04.1-CA11, CA63)", () => {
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
  });

  it("goes to the entry of 17b §1.2 whose number follows `g` within the window, never from a field, a dialog nor with a modifier", () => {
    expect(goTargetsOf(navItemsOf("agent")).map((t) => t.number)).toEqual([
      1, 2, 3, 4,
    ]);
    expect(goTargetsOf(navItemsOf("admin"))).toEqual(
      navItemsOf("admin").map(({ key, href }) => ({
        key,
        href,
        number: ORDER.indexOf(key) + 1,
      })),
    );
    // hidden entries keep their number: Administration stays 7
    expect(goTargetsOf(navItemsOf("admin")).at(-1)?.number).toBe(7);
    const key = (value: string, more: Partial<GoKeyFacts> = {}) => ({
      key: value,
      code: "",
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      busy: false,
      ...more,
    });
    const armed = goStep(null, key("g"), 100);
    expect(armed).toEqual({ armedAt: 100, number: null });
    expect(goStep(armed.armedAt, key("3"), 100 + GO_WINDOW_MS)).toEqual({
      armedAt: null,
      number: 3,
    });
    // a French top row without Shift types no digit; Shift on the way keeps the pending `g`
    expect(goStep(100, key('"', { code: "Digit3" }), 200).number).toBe(3);
    expect(goStep(100, key("Shift"), 200)).toEqual(armed);
    expect(goStep(100, key("3"), 101 + GO_WINDOW_MS).number).toBeNull();
    expect(goStep(null, key("3"), 200).number).toBeNull();
    for (const digit of ["0", "8", "t"]) {
      expect(goStep(100, key(digit), 200).number, digit).toBeNull();
    }
    for (const refused of [
      { busy: true },
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
    ]) {
      expect(goStep(null, key("g", refused), 100).armedAt).toBeNull();
      expect(goStep(100, key("3", refused), 200)).toEqual({
        armedAt: null,
        number: null,
      });
    }
  });

  it("puts the queues under three surtitles in the order of the rail, and sums the figures of the queues served alone (RUC-B §4.3, E04.1-CA06)", () => {
    const queues = navItemsOf("agent").find((item) => item.key === "queues");
    if (queues === undefined) {
      throw new Error("no queues entry");
    }
    const groups = subGroupsOf(queues.sections);
    expect(groups.map((g) => [g.group, g.sections.length])).toEqual([
      ["profiles", 3],
      ["verifications", 4],
      ["campaigns", 2],
    ]);
    expect(groups.flatMap((g) => g.sections)).toEqual(queues.sections);
    expect(subGroupsOf([])).toEqual([]);
    expect(entryCountOf(queues, {})).toBeNull();
    expect(
      entryCountOf(queues, {
        brandReviewQueue: { count: 7, late: 3 },
        portfolioQueue: { count: 5, late: 1 },
        // not a queue of this entry: left out of its total
        signups: { count: 90, late: 90 },
      }),
    ).toEqual({ count: 12, late: 4 });
  });
});
