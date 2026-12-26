// The rules of the member navigation (docs/mvp/18 §12.1 TD2.1 to TD2.6; 17 §2.1 to §2.5; 02 §21.5
// points 2 and 9): which entries a role sees and in which order, how long their labels are, where
// they lead, which one is active, which space a page demands and which pages the terms screen lets
// through. Pure functions of src/lib, read without a browser; the shell only draws them.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import enMember from "@/locales/en/member.json";
import frMember from "@/locales/fr/member.json";
import type { AppLocale } from "@/i18n/routing";
import {
  activePlaceOf,
  NAV_ENTRY_MAX,
  NAV_LABEL_MAX_LENGTH,
  navItemsOf,
  navLabelFits,
  SPACE_ENTRIES,
  subEntriesOf,
  type NavEntry,
} from "@/lib/member-nav";
import {
  ACCOUNT_PAGES,
  accountLabelKeyOf,
  accountPagesOf,
  isTermsExempt,
  MEMBER_PAGE_SLUGS,
  memberPageHref,
  memberPageHrefInLanguage,
  memberPageOfPath,
  memberPagePath,
  memberPageSegmentOfPath,
  spaceOf,
  spaceRedirectOf,
  TERMS_EXEMPT_PAGES,
  APPEAL_BADGE_PARAMETER,
  APPEAL_REQUEST_PARAMETER,
  appealHref,
  audienceJourneyHref,
  isNetworkCode,
  NETWORK_QUERY_PARAMETER,
  ownershipJourneyHref,
  PARENT_PAGES,
  type MemberPage,
} from "@/lib/member-paths";

const SPACE_GROUP = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "app",
  "[locale]",
  "(member)",
  "(space)",
);
const LOCALES: readonly AppLocale[] = ["fr", "en"];
const ROLES = ["advertiser", "creator"] as const;
const PAGES = Object.keys(MEMBER_PAGE_SLUGS) as MemberPage[];
const LABELS: Record<AppLocale, Record<string, string>> = {
  fr: frMember.shell.nav.entries,
  en: enMember.shell.nav.entries,
};

describe("TD2.1: five entries at most per role, in a fixed order (17 §2.1)", () => {
  it("lists the five entries of each space in the order of 17 §2.1", () => {
    const order = (role: (typeof ROLES)[number]) =>
      SPACE_ENTRIES[role].map(({ entry }) => entry);
    expect(order("advertiser")).toEqual([
      "home",
      "campaigns",
      "creators",
      "relations",
      "account",
    ] satisfies NavEntry[]);
    expect(order("creator")).toEqual([
      "home",
      "campaigns",
      "applications",
      "relations",
      "account",
    ] satisfies NavEntry[]);
    for (const role of ROLES) {
      expect(SPACE_ENTRIES[role].length).toBeLessThanOrEqual(NAV_ENTRY_MAX);
      // What a role sees keeps that order.
      const seen = navItemsOf(role).map(({ entry }) =>
        order(role).indexOf(entry),
      );
      expect(seen).toEqual([...seen].sort((a, b) => a - b));
    }
  });

  it("shows the entries whose screen exists only: Accueil, Campagnes (L3B), Créateurs (L3F), Relations (L4B) and Compte for a brand, Accueil, Campagnes (L3D), Candidature (L4B), Relations (L4D) and Compte for a creator", () => {
    expect(navItemsOf("advertiser")).toEqual([
      { entry: "home", page: "advertiserHome" },
      { entry: "campaigns", page: "advertiserCampaigns" },
      { entry: "creators", page: "advertiserCreators" },
      { entry: "relations", page: "advertiserRelations" },
      { entry: "account", page: "accountHub" },
    ]);
    expect(navItemsOf("creator")).toEqual([
      { entry: "home", page: "creatorHome" },
      { entry: "campaigns", page: "advertiserCampaigns" },
      { entry: "applications", page: "creatorApplications" },
      { entry: "relations", page: "introductionInvitations" },
      { entry: "account", page: "accountHub" },
    ]);
  });
});

describe("TD2.2: labels of 11 characters at most, FR and EN, read in the translation files", () => {
  it("keeps every label of member.json within the limit, in both languages", () => {
    expect(NAV_LABEL_MAX_LENGTH).toBe(11);
    for (const locale of LOCALES) {
      for (const [entry, label] of Object.entries(LABELS[locale])) {
        expect(navLabelFits(label), `${locale} ${entry}: « ${label} »`).toBe(
          true,
        );
      }
    }
  });

  it("refuses « Candidatures » (12) and counts characters, not UTF-16 units", () => {
    expect(navLabelFits("Candidatures")).toBe(false);
    expect(navLabelFits("Préférences")).toBe(true); // 11, accents count once
    expect(navLabelFits("Créateurs")).toBe(true);
    expect(navLabelFits("Relations😀😀")).toBe(true); // 11 code points, 13 UTF-16 units
    expect(navLabelFits("Relations😀😀😀")).toBe(false);
  });

  it("has a label for each visible entry and none for an entry without a screen (02 §21.5 point 9)", () => {
    const visible = [
      ...new Set(ROLES.flatMap((role) => navItemsOf(role).map((i) => i.entry))),
    ].sort();
    for (const locale of LOCALES) {
      expect(Object.keys(LABELS[locale]).sort(), locale).toEqual(visible);
    }
  });
});

describe("TD2.3: every visible entry leads to a page that exists", () => {
  it("leads each entry to its page, in French and in English: no dead link", () => {
    for (const role of ROLES) {
      for (const item of navItemsOf(role)) {
        for (const locale of LOCALES) {
          const slug = MEMBER_PAGE_SLUGS[item.page][locale];
          expect(
            existsSync(path.join(SPACE_GROUP, ...slug.split("/"), "page.tsx")),
            `${role} ${item.entry} → /${locale}/${slug}`,
          ).toBe(true);
          expect(
            memberPageOfPath(memberPageHref(item.page, locale), locale),
          ).toBe(item.page);
        }
      }
    }
  });
});

describe("TD2.4: the active entry of each page", () => {
  const EXPECTED: Record<MemberPage, NavEntry | null> = {
    signIn: null,
    signupDoors: null,
    signupAdvertiser: null,
    signupCreator: null,
    advertiserHome: "home",
    creatorHome: "home",
    advertiserCampaigns: "campaigns",
    advertiserCampaign: "campaigns",
    advertiserCampaignPreview: "campaigns",
    creatorBrandPage: "campaigns",
    creatorApplication: "campaigns",
    creatorApplications: "applications",
    advertiserCreators: "creators",
    advertiserCreatorProfile: "creators",
    advertiserShortlists: "creators",
    advertiserShortlist: "creators",
    advertiserSelectionRequest: "creators",
    advertiserRelations: "relations",
    advertiserRequests: "relations",
    // both roles: the invitations are a brand's page of the rubric and a creator's "Mes relations"; the detail hangs below
    introductionInvitations: "relations",
    introductionInvitation: "relations",
    // L4F-05: the conversations of both roles, the thread of each space hanging below them
    introductionConversations: "relations",
    introductionConversation: "relations",
    introductionConversationPrivate: "relations",
    accountHub: "account",
    accountDetails: "account",
    accountProfile: "account",
    accountProfilePreview: "account",
    accountVerifications: "account",
    accountVerificationOwnership: "account",
    accountVerificationAudience: "account",
    accountVerificationAppeal: "account",
    accountBrandVerification: "account",
    accountPreferences: "account",
    accountSessions: "account",
    accountData: "account",
  };

  it("marks the entry of every page in both languages, Compte on every page of mon compte", () => {
    for (const page of PAGES) {
      for (const locale of LOCALES) {
        const found = memberPageOfPath(
          `/${MEMBER_PAGE_SLUGS[page][locale]}`,
          locale,
        );
        expect(found, `/${locale}/${MEMBER_PAGE_SLUGS[page][locale]}`).toBe(
          page,
        );
        expect(activePlaceOf(found)?.entry ?? null, page).toBe(EXPECTED[page]);
      }
    }
  });

  it("marks none on an unknown path, a slug of the other language or a deeper path", () => {
    expect(memberPageOfPath("/compte/", "fr")).toBe("accountHub");
    for (const [pathname, locale] of [
      ["/", "fr"],
      ["/inconnue", "fr"],
      ["/compte", "en"],
      ["/account/data", "fr"],
      ["/compte/donnees/plus", "fr"],
    ] as const) {
      expect(memberPageOfPath(pathname, locale), pathname).toBeNull();
    }
    expect(activePlaceOf(null)).toBeNull();
  });
});

const LIST_ID = "0b6a4f0e-8f3c-4c7e-9d51-2f6e3a1c9b77";

describe("L3F-T11: the pages of the profile and the lists, below « Créateurs » (D74; 17 §4.4, §4.9)", () => {
  it("addresses the profile by its alias, the lists and one list by their identifier, in both languages", () => {
    expect(memberPageHref("advertiserCreatorProfile", "fr", "7K3M")).toBe(
      "/createurs/profil/7K3M",
    );
    expect(memberPageHref("advertiserCreatorProfile", "en", "7K3M")).toBe(
      "/creators/profile/7K3M",
    );
    expect(memberPageHref("advertiserShortlists", "fr")).toBe(
      "/createurs/selections",
    );
    expect(memberPageHref("advertiserShortlist", "en", LIST_ID)).toBe(
      `/creators/selections/${LIST_ID}`,
    );
    for (const [page, locale, path] of [
      ["advertiserCreatorProfile", "fr", "/createurs/profil/7K3M"],
      ["advertiserCreatorProfile", "en", "/creators/profile/7K3M"],
      ["advertiserShortlists", "fr", "/createurs/selections"],
      ["advertiserShortlists", "en", "/creators/selections"],
      ["advertiserShortlist", "fr", `/createurs/selections/${LIST_ID}`],
      ["advertiserShortlist", "en", `/creators/selections/${LIST_ID}`],
    ] as const) {
      expect(memberPageOfPath(path, locale), path).toBe(page);
    }
    expect(memberPageSegmentOfPath("/createurs/profil/7K3M", "fr")).toBe(
      "7K3M",
    );
  });

  it("R3g: the other language of any page keeps its dynamic segment and its query, never the `[id]` of the slug", () => {
    const SEGMENT = "KC8MFQ";
    const dynamic = PAGES.filter((page) =>
      MEMBER_PAGE_SLUGS[page].fr.includes("[id]"),
    );
    expect(dynamic.length).toBeGreaterThan(0);
    for (const page of dynamic) {
      for (const [from, to] of [
        ["en", "fr"],
        ["fr", "en"],
      ] as const) {
        const path = memberPageHref(page, from, SEGMENT);
        const expected = memberPageHref(page, to, SEGMENT);
        expect(memberPageHrefInLanguage(path, from, to), path).toBe(expected);
        expect(expected).not.toMatch(/[[\]]/);
        expect(
          memberPageHrefInLanguage(path, from, to, "page=2&F6=FR"),
          path,
        ).toBe(`${expected}?page=2&F6=FR`);
      }
    }
    // A page without a segment, a query already prefixed, an empty one, a path that is no page.
    expect(memberPageHrefInLanguage("/compte/donnees", "fr", "en")).toBe(
      "/account/data",
    );
    expect(memberPageHrefInLanguage("/account", "en", "fr", "?step=3")).toBe(
      "/compte?step=3",
    );
    expect(memberPageHrefInLanguage("/account", "en", "fr", "?")).toBe(
      "/compte",
    );
    expect(memberPageHrefInLanguage("/nowhere", "en", "fr")).toBeNull();
  });

  it("places the profile under the search and a list under « Mes sélections », both brand pages", () => {
    expect(activePlaceOf("advertiserCreators")).toEqual({
      entry: "creators",
      sub: "advertiserCreators",
    });
    expect(activePlaceOf("advertiserCreatorProfile")).toEqual({
      entry: "creators",
      sub: "advertiserCreators",
    });
    expect(activePlaceOf("advertiserSelectionRequest")).toEqual({
      entry: "creators",
      sub: "advertiserCreators",
    });
    expect(activePlaceOf("advertiserShortlists")).toEqual({
      entry: "creators",
      sub: "advertiserShortlists",
    });
    expect(activePlaceOf("advertiserShortlist")).toEqual({
      entry: "creators",
      sub: "advertiserShortlists",
    });
    for (const page of [
      "advertiserCreatorProfile",
      "advertiserShortlists",
      "advertiserShortlist",
    ] as const) {
      expect(spaceOf(page), page).toBe("advertiser");
      expect(spaceRedirectOf(page, "creator"), page).toBe("creatorHome");
    }
  });
});

describe("TD2.5: the space a page demands (17 §2.5, 05 RG66)", () => {
  it("sends a creator from the brand space to their home, and an advertiser from the creator's", () => {
    expect(spaceRedirectOf("advertiserHome", "creator")).toBe("creatorHome");
    expect(spaceRedirectOf("creatorHome", "advertiser")).toBe("advertiserHome");
    expect(spaceRedirectOf("advertiserHome", "advertiser")).toBeNull();
    expect(spaceRedirectOf("creatorHome", "creator")).toBeNull();
    // the page of the brand of an open campaign is a creator's: a brand is sent home (RUI-05, E05b.1)
    expect(spaceOf("creatorBrandPage")).toBe("creator");
    expect(spaceOf("creatorApplication")).toBe("creator");
    expect(spaceOf("creatorApplications")).toBe("creator");
    expect(spaceRedirectOf("creatorApplications", "advertiser")).toBe(
      "advertiserHome",
    );
    expect(spaceRedirectOf("creatorBrandPage", "advertiser")).toBe(
      "advertiserHome",
    );
  });

  it("lets both roles into mon compte, common to the two spaces", () => {
    for (const page of ACCOUNT_PAGES) {
      expect(spaceOf(page), page).toBeNull();
      for (const role of ROLES) {
        expect(spaceRedirectOf(page, role), `${role} ${page}`).toBeNull();
      }
    }
  });
});

describe("TD2.6: the pages the blocking terms screen lets through (05 RG28, J7 A3)", () => {
  it("exempts exactly TERMS_EXEMPT_PAGES: the page-menu, mes préférences and mes données", () => {
    expect([...TERMS_EXEMPT_PAGES].sort()).toEqual([
      "accountData",
      "accountHub",
      "accountPreferences",
    ]);
    for (const page of PAGES) {
      expect(isTermsExempt(page), page).toBe(TERMS_EXEMPT_PAGES.includes(page));
    }
  });

  it("keeps the homes and mes informations behind the screen", () => {
    for (const page of [
      "advertiserHome",
      "creatorHome",
      "accountDetails",
      "accountSessions",
    ] as const) {
      expect(isTermsExempt(page), page).toBe(false);
    }
  });
});

describe("TN2: the page-menu of mon compte and mes informations (D74, sn-fiche Adresses)", () => {
  it("gives accountHub and accountDetails their FR and EN slugs, unique in each language", () => {
    expect(MEMBER_PAGE_SLUGS.accountHub).toEqual({
      fr: "compte",
      en: "account",
    });
    expect(MEMBER_PAGE_SLUGS.accountDetails).toEqual({
      fr: "compte/informations",
      en: "account/details",
    });
    for (const locale of LOCALES) {
      const slugs = PAGES.map((page) => MEMBER_PAGE_SLUGS[page][locale]);
      expect(new Set(slugs).size, locale).toBe(slugs.length);
    }
  });

  it("tells the two pages apart by their path, and keeps the page-menu out of ACCOUNT_PAGES", () => {
    expect(memberPageOfPath("/compte", "fr")).toBe("accountHub");
    expect(memberPageOfPath("/account", "en")).toBe("accountHub");
    expect(memberPageOfPath("/compte/informations", "fr")).toBe(
      "accountDetails",
    );
    expect(memberPageOfPath("/account/details", "en")).toBe("accountDetails");
    expect(memberPageOfPath("/account/details", "fr")).toBeNull();
    expect(ACCOUNT_PAGES).not.toContain("accountHub");
    expect(activePlaceOf("accountHub")?.entry).toBe("account");
  });

  it("exempts the page-menu from the terms screen, never mes informations", () => {
    expect(isTermsExempt("accountHub")).toBe(true);
    expect(isTermsExempt("accountDetails")).toBe(false);
  });
});

describe("TN1: the sub-entries of a rubric and the place of a page (D74, sn-fiche)", () => {
  it("gives Compte the pages of mon compte in the order of ACCOUNT_PAGES, and Accueil none", () => {
    expect(subEntriesOf("account")).toEqual([...ACCOUNT_PAGES]);
    expect(subEntriesOf("account")).toEqual([
      "accountDetails",
      "accountPreferences",
      "accountSessions",
      "accountData",
    ]);
    for (const entry of ["home", "campaigns", "applications"] as const) {
      expect(subEntriesOf(entry), entry).toEqual([]);
    }
    // "Relations" shows "Demandes", "Invitations" then "Conversations" (L4D-08, L4F-05; D74); a creator's
    // "Mes relations" holds the invitations and the conversations, no "Demandes"
    expect(subEntriesOf("relations")).toEqual([
      "advertiserRequests",
      "introductionInvitations",
      "introductionConversations",
    ]);
    expect(subEntriesOf("relations", "advertiser")).toEqual([
      "advertiserRequests",
      "introductionInvitations",
      "introductionConversations",
    ]);
    expect(subEntriesOf("relations", "creator")).toEqual([
      "introductionInvitations",
      "introductionConversations",
    ]);
    // "Créateurs" has its sub-menu since L3F, commit 11: the search, then "Mes sélections" (D74)
    expect(subEntriesOf("creators")).toEqual([
      "advertiserCreators",
      "advertiserShortlists",
    ]);
  });

  it("places the page-menu on its rubric, a sub-page under it, a home on its entry", () => {
    expect(activePlaceOf("accountHub")).toEqual({
      entry: "account",
      sub: null,
    });
    expect(activePlaceOf("accountData")).toEqual({
      entry: "account",
      sub: "accountData",
    });
    for (const page of ACCOUNT_PAGES) {
      expect(activePlaceOf(page), page).toEqual({
        entry: "account",
        sub: page,
      });
    }
    expect(activePlaceOf("advertiserHome")).toEqual({
      entry: "home",
      sub: null,
    });
    expect(activePlaceOf("creatorHome")).toEqual({ entry: "home", sub: null });
  });

  it("places the invitations and the detail of an introduction under « Mises en relation », for both roles (L4D-08)", () => {
    expect(activePlaceOf("introductionInvitations")).toEqual({
      entry: "relations",
      sub: "introductionInvitations",
    });
    // the detail hangs below the invitations whichever page led to it
    expect(activePlaceOf("introductionInvitation")).toEqual({
      entry: "relations",
      sub: "introductionInvitations",
    });
    expect(memberPageHref("introductionInvitations", "fr")).toBe(
      "/mises-en-relation/invitations",
    );
    expect(memberPageHref("introductionInvitations", "en")).toBe(
      "/introductions/invitations",
    );
    expect(memberPageHref("introductionInvitation", "en", "abc")).toBe(
      "/introductions/invitations/abc",
    );
    // neither is a space's: a creator and a brand both reach them
    expect(spaceOf("introductionInvitations")).toBeNull();
    expect(spaceOf("introductionInvitation")).toBeNull();
  });

  it("addresses the conversations and each space of a thread, in both languages, below « Conversations » (L4F-05, modele §8)", () => {
    expect(memberPageHref("introductionConversations", "fr")).toBe(
      "/mises-en-relation/conversations",
    );
    expect(memberPageHref("introductionConversations", "en")).toBe(
      "/introductions/conversations",
    );
    expect(memberPageHref("introductionConversation", "fr", "abc")).toBe(
      "/mises-en-relation/conversations/abc",
    );
    expect(memberPageHref("introductionConversationPrivate", "fr", "abc")).toBe(
      "/mises-en-relation/conversations/abc/prive",
    );
    expect(memberPageHref("introductionConversationPrivate", "en", "abc")).toBe(
      "/introductions/conversations/abc/private",
    );
    for (const locale of LOCALES) {
      for (const page of [
        "introductionConversations",
        "introductionConversation",
        "introductionConversationPrivate",
      ] as const) {
        const href = memberPageHref(page, locale, "abc");
        expect(memberPageOfPath(href, locale), href).toBe(page);
      }
    }
    // a thread hangs below the list, the list is a sub-entry of the rubric for both roles
    expect(activePlaceOf("introductionConversations")).toEqual({
      entry: "relations",
      sub: "introductionConversations",
    });
    expect(activePlaceOf("introductionConversationPrivate")).toEqual({
      entry: "relations",
      sub: "introductionConversations",
    });
    expect(spaceOf("introductionConversations")).toBeNull();
    expect(spaceOf("introductionConversation")).toBeNull();
  });

  it("places neither the journey nor an unknown path", () => {
    expect(activePlaceOf(null)).toBeNull();
    expect(activePlaceOf(memberPageOfPath("/inconnue", "fr"))).toBeNull();
    for (const page of [
      "signIn",
      "signupDoors",
      "signupAdvertiser",
      "signupCreator",
    ] as const) {
      expect(activePlaceOf(page), page).toBeNull();
    }
  });
});

describe("L2B-11, L2D-12: the profile leads the pages of Compte, a brand's or a creator's (17 §4.2, §5.2, EC-L2B-7)", () => {
  it("gives both roles their profile first, then the common pages, a creator « Mes vérifications » between the two (inverted at L2D: a creator used to have the common pages only; RUI-02, E14.1-CA01)", () => {
    expect(accountPagesOf()).toEqual(["accountProfile", ...ACCOUNT_PAGES]);
    expect(accountPagesOf("advertiser")).toEqual([
      "accountProfile",
      ...ACCOUNT_PAGES,
    ]);
    expect(subEntriesOf("account", "advertiser")[0]).toBe("accountProfile");
    expect(subEntriesOf("account", "creator")).toEqual([
      "accountProfile",
      "accountVerifications",
      ...ACCOUNT_PAGES,
    ]);
    // without a role: the pages common to both, as before
    expect(subEntriesOf("account")).toEqual([...ACCOUNT_PAGES]);
  });

  it("labels the profile page by role: Mon profil de marque for a brand, Mon profil for a creator; the others alike", () => {
    expect(accountLabelKeyOf("accountProfile", "advertiser")).toBe(
      "accountProfile",
    );
    expect(accountLabelKeyOf("accountProfile", "creator")).toBe(
      "accountProfileCreator",
    );
    for (const page of ACCOUNT_PAGES) {
      expect(accountLabelKeyOf(page, "creator"), page).toBe(page);
      expect(accountLabelKeyOf(page, "advertiser"), page).toBe(page);
    }
  });

  it("addresses the page in both languages and places it under Compte, keeping it out of the common list", () => {
    expect(MEMBER_PAGE_SLUGS.accountProfile).toEqual({
      fr: "compte/profil",
      en: "account/profile",
    });
    expect(memberPageOfPath("/compte/profil", "fr")).toBe("accountProfile");
    expect(memberPageOfPath("/account/profile", "en")).toBe("accountProfile");
    expect(memberPageOfPath("/account/profile", "fr")).toBeNull();
    expect(activePlaceOf("accountProfile")).toEqual({
      entry: "account",
      sub: "accountProfile",
    });
    expect(ACCOUNT_PAGES).not.toContain("accountProfile");
    expect(isTermsExempt("accountProfile")).toBe(false);
  });

  it("addresses the ownership journey below « Mes vérifications », in both languages, with the network in the query and that page kept active (L2E 18, RUI-02)", () => {
    expect(MEMBER_PAGE_SLUGS.accountVerificationOwnership).toEqual({
      fr: "compte/profil/verification/propriete",
      en: "account/profile/verification/ownership",
    });
    expect(NETWORK_QUERY_PARAMETER).toBe("network");
    expect(ownershipJourneyHref("instagram", "fr")).toBe(
      "/compte/profil/verification/propriete?network=instagram",
    );
    expect(ownershipJourneyHref("tiktok", "en")).toBe(
      "/account/profile/verification/ownership?network=tiktok",
    );
    for (const locale of LOCALES) {
      const href = memberPageHref("accountVerificationOwnership", locale);
      expect(memberPageOfPath(href, locale), href).toBe(
        "accountVerificationOwnership",
      );
    }
    expect(
      memberPageOfPath("/account/profile/verification/ownership", "fr"),
    ).toBeNull();
    expect(PARENT_PAGES).toEqual({
      introductionInvitation: "introductionInvitations",
      introductionConversation: "introductionConversations",
      introductionConversationPrivate: "introductionConversations",
      advertiserCampaign: "advertiserCampaigns",
      advertiserCampaignPreview: "advertiserCampaigns",
      creatorBrandPage: "advertiserCampaigns",
      creatorApplication: "advertiserCampaigns",
      advertiserSelectionRequest: "advertiserCreators",
      advertiserCreatorProfile: "advertiserCreators",
      advertiserShortlist: "advertiserShortlists",
      accountProfilePreview: "accountProfile",
      accountVerificationOwnership: "accountVerifications",
      accountVerificationAudience: "accountVerifications",
      accountVerificationAppeal: "accountVerifications",
      accountBrandVerification: "accountProfile",
    });
    expect(MEMBER_PAGE_SLUGS.accountVerifications).toEqual({
      fr: "compte/verifications",
      en: "account/verifications",
    });
    for (const page of [
      "accountVerifications",
      "accountVerificationOwnership",
    ] as const) {
      expect(activePlaceOf(page), page).toEqual({
        entry: "account",
        sub: "accountVerifications",
      });
    }
    expect(isTermsExempt("accountVerifications")).toBe(false);
    expect(ACCOUNT_PAGES).not.toContain("accountVerificationOwnership");
    expect(isTermsExempt("accountVerificationOwnership")).toBe(false);
  });

  it("addresses the preview of what a brand sees below the profile too, in both languages, with no query (L2G 14)", () => {
    expect(MEMBER_PAGE_SLUGS.accountProfilePreview).toEqual({
      fr: "compte/profil/apercu",
      en: "account/profile/preview",
    });
    for (const locale of LOCALES) {
      const href = memberPageHref("accountProfilePreview", locale);
      expect(memberPageOfPath(href, locale), href).toBe(
        "accountProfilePreview",
      );
    }
    expect(activePlaceOf("accountProfilePreview")).toEqual({
      entry: "account",
      sub: "accountProfile",
    });
    expect(ACCOUNT_PAGES).not.toContain("accountProfilePreview");
    expect(isTermsExempt("accountProfilePreview")).toBe(false);
  });

  it("addresses the audience journey below « Mes vérifications », in both languages, with the network in the query and that page kept active (L2E 19, RUI-03)", () => {
    expect(MEMBER_PAGE_SLUGS.accountVerificationAudience).toEqual({
      fr: "compte/profil/verification/audience",
      en: "account/profile/verification/audience",
    });
    expect(audienceJourneyHref("instagram", "fr")).toBe(
      "/compte/profil/verification/audience?network=instagram",
    );
    expect(audienceJourneyHref("youtube", "en")).toBe(
      "/account/profile/verification/audience?network=youtube",
    );
    for (const locale of LOCALES) {
      const href = memberPageHref("accountVerificationAudience", locale);
      expect(memberPageOfPath(href, locale), href).toBe(
        "accountVerificationAudience",
      );
    }
    expect(activePlaceOf("accountVerificationAudience")).toEqual({
      entry: "account",
      sub: "accountVerifications",
    });
    expect(ACCOUNT_PAGES).not.toContain("accountVerificationAudience");
    expect(isTermsExempt("accountVerificationAudience")).toBe(false);
  });

  it("addresses the contest of a decision below the profile too, in both languages, the decision in the query (L2F 17)", () => {
    expect(MEMBER_PAGE_SLUGS.accountVerificationAppeal).toEqual({
      fr: "compte/profil/verification/contestation",
      en: "account/profile/verification/appeal",
    });
    const id = "5c1f0a3e-8a47-4c0b-9b53-0e2b9a1d7f10";
    expect(appealHref({ kind: "refusal", requestId: id }, "fr")).toBe(
      `/compte/profil/verification/contestation?${APPEAL_REQUEST_PARAMETER}=${id}`,
    );
    expect(appealHref({ kind: "revocation", badgeId: id }, "en")).toBe(
      `/account/profile/verification/appeal?${APPEAL_BADGE_PARAMETER}=${id}`,
    );
    for (const locale of LOCALES) {
      const href = memberPageHref("accountVerificationAppeal", locale);
      expect(memberPageOfPath(href, locale), href).toBe(
        "accountVerificationAppeal",
      );
    }
    expect(activePlaceOf("accountVerificationAppeal")).toEqual({
      entry: "account",
      sub: "accountVerifications",
    });
    expect(ACCOUNT_PAGES).not.toContain("accountVerificationAppeal");
    expect(isTermsExempt("accountVerificationAppeal")).toBe(false);
  });

  it("addresses the brand verification below the profile too, in both languages, with no network in the address (L2E 20)", () => {
    expect(MEMBER_PAGE_SLUGS.accountBrandVerification).toEqual({
      fr: "compte/profil/marque-verifiee",
      en: "account/profile/verified-brand",
    });
    for (const locale of LOCALES) {
      const href = memberPageHref("accountBrandVerification", locale);
      expect(memberPageOfPath(href, locale), href).toBe(
        "accountBrandVerification",
      );
      expect(href).not.toContain("?");
    }
    expect(activePlaceOf("accountBrandVerification")).toEqual({
      entry: "account",
      sub: "accountProfile",
    });
    expect(ACCOUNT_PAGES).not.toContain("accountBrandVerification");
    expect(isTermsExempt("accountBrandVerification")).toBe(false);
  });

  it("reads a network code as the reference list writes it, and nothing else", () => {
    for (const code of ["instagram", "x", "tiktok", "some_network_2"]) {
      expect(isNetworkCode(code), code).toBe(true);
    }
    for (const code of [
      "",
      "Instagram",
      "insta gram",
      "insta-gram",
      "_instagram",
      "instagram_",
      "a__b",
      "@camille",
      "../etc",
      "a".repeat(64),
    ]) {
      expect(isNetworkCode(code), code).toBe(false);
    }
  });
});

describe("L3B-09: the campaigns of a brand, a list and a form with an identifier in the address (17 §2.6, §4.3)", () => {
  const ID = "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a10";

  it("addresses the list and the form in both languages, the form below the list in the column", () => {
    expect(MEMBER_PAGE_SLUGS.advertiserCampaigns).toEqual({
      fr: "campagnes",
      en: "campaigns",
    });
    expect(MEMBER_PAGE_SLUGS.advertiserCampaign).toEqual({
      fr: "campagnes/[id]",
      en: "campaigns/[id]",
    });
    expect(memberPageOfPath("/campagnes", "fr")).toBe("advertiserCampaigns");
    expect(memberPageOfPath("/campaigns", "en")).toBe("advertiserCampaigns");
    expect(memberPageOfPath(`/campagnes/${ID}`, "fr")).toBe(
      "advertiserCampaign",
    );
    expect(memberPageOfPath(`/campaigns/${ID}`, "en")).toBe(
      "advertiserCampaign",
    );
    expect(activePlaceOf("advertiserCampaigns")).toEqual({
      entry: "campaigns",
      sub: null,
    });
    expect(activePlaceOf("advertiserCampaign")).toEqual({
      entry: "campaigns",
      sub: null,
    });
    expect(subEntriesOf("campaigns", "advertiser")).toEqual([]);
  });

  it("tells a campaign path from the other language's, and from a deeper one", () => {
    for (const [pathname, locale] of [
      [`/campaigns/${ID}`, "fr"],
      [`/campagnes/${ID}`, "en"],
      [`/campagnes/${ID}/preview`, "fr"],
      [`/campaigns/${ID}/apercu`, "en"],
      ["/campagnes/a/b/c", "fr"],
    ] as const) {
      expect(memberPageOfPath(pathname, locale), pathname).toBeNull();
    }
  });

  it("fills the dynamic segment of an address, and reads it back from a path", () => {
    expect(memberPageHref("advertiserCampaign", "fr", ID)).toBe(
      `/campagnes/${ID}`,
    );
    expect(memberPageHref("advertiserCampaign", "en", ID)).toBe(
      `/campaigns/${ID}`,
    );
    expect(memberPagePath("advertiserCampaign", "en", ID)).toBe(
      `/en/campaigns/${ID}`,
    );
    expect(memberPageSegmentOfPath(`/campagnes/${ID}`, "fr")).toBe(ID);
    expect(memberPageSegmentOfPath("/campagnes", "fr")).toBeNull();
    expect(memberPageSegmentOfPath("/compte", "fr")).toBeNull();
    expect(memberPageSegmentOfPath("/inconnue/x", "fr")).toBeNull();
  });

  it("shares the campaigns between the two spaces (L3D-A §7): the list and the record belong to none, so neither role is sent home", () => {
    expect(spaceOf("advertiserCampaigns")).toBeNull();
    expect(spaceOf("advertiserCampaign")).toBeNull();
    expect(spaceRedirectOf("advertiserCampaigns", "creator")).toBeNull();
    expect(spaceRedirectOf("advertiserCampaign", "creator")).toBeNull();
    expect(spaceRedirectOf("advertiserCampaigns", "advertiser")).toBeNull();
    expect(isTermsExempt("advertiserCampaigns")).toBe(false);
  });
});

describe("L3B-11: what a creator sees, the preview of a campaign, a third segment below the form (17 §2.6, §4.3)", () => {
  const ID = "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a10";

  it("addresses the preview in both languages, below the list in the column, the identifier carried", () => {
    expect(MEMBER_PAGE_SLUGS.advertiserCampaignPreview).toEqual({
      fr: "campagnes/[id]/apercu",
      en: "campaigns/[id]/preview",
    });
    expect(memberPageOfPath(`/campagnes/${ID}/apercu`, "fr")).toBe(
      "advertiserCampaignPreview",
    );
    expect(memberPageOfPath(`/campaigns/${ID}/preview`, "en")).toBe(
      "advertiserCampaignPreview",
    );
    expect(memberPageHref("advertiserCampaignPreview", "fr", ID)).toBe(
      `/campagnes/${ID}/apercu`,
    );
    expect(memberPagePath("advertiserCampaignPreview", "en", ID)).toBe(
      `/en/campaigns/${ID}/preview`,
    );
    expect(memberPageSegmentOfPath(`/campagnes/${ID}/apercu`, "fr")).toBe(ID);
    expect(activePlaceOf("advertiserCampaignPreview")).toEqual({
      entry: "campaigns",
      sub: null,
    });
  });

  it("keeps the form and the preview apart, and the other language's slug is no page", () => {
    expect(memberPageOfPath(`/campagnes/${ID}`, "fr")).toBe(
      "advertiserCampaign",
    );
    expect(memberPageOfPath(`/campagnes/${ID}/apercu`, "en")).toBeNull();
    expect(memberPageOfPath(`/campaigns/${ID}/apercu`, "en")).toBeNull();
  });

  it("belongs to the brand's space: a creator is sent to their own home", () => {
    expect(spaceOf("advertiserCampaignPreview")).toBe("advertiser");
    expect(spaceRedirectOf("advertiserCampaignPreview", "creator")).toBe(
      "creatorHome",
    );
    expect(
      spaceRedirectOf("advertiserCampaignPreview", "advertiser"),
    ).toBeNull();
    expect(isTermsExempt("advertiserCampaignPreview")).toBe(false);
  });
});
