// The member pages of apps/web and their localized paths (docs/mvp/17 §2.6; 21 EC-15): each page
// has one address per language, its segments translated (/fr/inscription/marque ·
// /en/signup/brand). A page reached under the other language's slug is sent to its own one, like
// the public documents (src/lib/legal-documents.ts). The landing is rewired to these paths at J9.
import type { SignupDoor } from "@influx/contracts/auth";
import type { AppLocale } from "@/i18n/routing";

export type MemberPage =
  | "signIn"
  | "signupDoors"
  | "signupAdvertiser"
  | "signupCreator"
  | "advertiserHome"
  | "creatorHome"
  | "advertiserCampaigns"
  | "advertiserCampaign"
  | "advertiserCampaignPreview"
  | "creatorBrandPage"
  | "creatorApplication"
  | "creatorApplications"
  | "advertiserRelations"
  | "advertiserRequests"
  | "introductionInvitations"
  | "introductionInvitation"
  | "introductionConversations"
  | "introductionConversation"
  | "introductionConversationPrivate"
  | "advertiserCreators"
  | "advertiserCreatorProfile"
  | "advertiserShortlists"
  | "advertiserShortlist"
  | "advertiserSelectionRequest"
  | "accountHub"
  | "accountDetails"
  | "accountProfile"
  | "accountProfilePreview"
  | "accountVerifications"
  | "accountVerificationOwnership"
  | "accountVerificationAudience"
  | "accountVerificationAppeal"
  | "accountBrandVerification"
  | "accountPreferences"
  | "accountSessions"
  | "accountData";

export const MEMBER_PAGE_SLUGS: Readonly<
  Record<MemberPage, Readonly<Record<AppLocale, string>>>
> = {
  signIn: { fr: "connexion", en: "sign-in" },
  signupDoors: { fr: "inscription", en: "signup" },
  signupAdvertiser: { fr: "inscription/marque", en: "signup/brand" },
  signupCreator: { fr: "inscription/createur", en: "signup/creator" },
  advertiserHome: { fr: "marque", en: "brand" },
  creatorHome: { fr: "createur", en: "creator" },
  // "Mes campagnes" (17 §4.3, M3; L3B, commit 09): the list of a brand's campaigns, the entry of its column; its
  // campaign form is a child of it, the identifier of the campaign being the one dynamic segment of a member address.
  advertiserCampaigns: { fr: "campagnes", en: "campaigns" },
  advertiserCampaign: { fr: "campagnes/[id]", en: "campaigns/[id]" },
  // "Créateurs" (17 §4.4, M4; L3F, commit 10): the anonymous search of a brand, the entry of its column; the applied
  // criteria are the query of the address (creator-search-view.ts), never a path segment.
  advertiserCreators: { fr: "createurs", en: "creators" },
  // "Profil anonyme" (17 §4.4, §7.1; 10 RG50; L3F, commit 11): the card of a creator opened, a child of the search; the
  // one dynamic segment is the ALIAS of the card, the only reference of a creator a brand holds (RG65). Its query is
  // the search's own address, so that the way back finds the page it left.
  advertiserCreatorProfile: {
    fr: "createurs/profil/[id]",
    en: "creators/profile/[id]",
  },
  // "Mes sélections" (17 §4.9, 10 RG51; L3F, commit 11): the brand's private lists, the second page of "Créateurs" (D74);
  // a list is the child below it, its opaque identifier the dynamic segment (the English path is
  // translated, « selections »).
  advertiserShortlists: {
    fr: "createurs/selections",
    en: "creators/selections",
  },
  advertiserShortlist: {
    fr: "createurs/selections/[id]",
    en: "creators/selections/[id]",
  },
  // "Demander une sélection à l'équipe" (17 §4.4, 10 RG61; L3F, commits 10 and 11): a child of the search; it takes the
  // criteria and the campaign of the search back from the query of the address.
  advertiserSelectionRequest: {
    fr: "createurs/demande-de-selection",
    en: "creators/selection-request",
  },
  // "Ce que voit un créateur" (17 §2.6, §4.3; 09 RG102, CA68; L3B, commit 11): the brand reads its campaign as the
  // platform serves it to a creator, a child of the form, nothing to enter; the same identifier, no query.
  advertiserCampaignPreview: {
    fr: "campagnes/[id]/apercu",
    en: "campaigns/[id]/preview",
  },
  // "Page de la marque" (17 §5.6; E05b.1; RUI-05): the published brand of an open campaign as a creator reads it,
  // a child of "Campagnes"; the one dynamic segment is the CAMPAIGN's identifier, never a brand's (RU-24, 06 RG75).
  creatorBrandPage: {
    fr: "campagnes/[id]/marque",
    en: "campaigns/[id]/brand",
  },
  // "Candidater" (17 §5.6, C7; 11 RG45 to RG53; jalons/l4b line 06): the application of a creator to one open campaign,
  // a child of "Campagnes"; the one dynamic segment is the CAMPAIGN's identifier (RG45: no application without one).
  creatorApplication: {
    fr: "campagnes/[id]/candidater",
    en: "campaigns/[id]/apply",
  },
  // "Mes candidatures" (17 §5.7, C8; 11 RG71 to RG81; jalons/l4b line 07): the applications of a creator and their eight
  // states, the entry « applications » of its column; no dynamic segment, nothing in the query.
  creatorApplications: { fr: "candidatures", en: "applications" },
  // "Mises en relation" (17 §2.1, §4.6; D74; jalons/l4b line 08): the page-menu of a brand's fourth entry, a list of links
  // to the pages of the rubric, and "Demandes" (M6), its first page: the requests the brand opened and where they stand.
  advertiserRelations: { fr: "mises-en-relation", en: "introductions" },
  advertiserRequests: {
    fr: "mises-en-relation/demandes",
    en: "introductions/requests",
  },
  // "Invitations" (17 §5.8, §7.2; 13 RG66, RG100; archives/jalons/l4d line 08): the introductions at state 3 a member was invited
  // to, common to both roles (a brand's page of the rubric, a creator's "Mes relations"), so in no space.
  introductionInvitations: {
    fr: "mises-en-relation/invitations",
    en: "introductions/invitations",
  },
  // "Invitation" (17 §7.2; 13 RG66 to RG73; archives/jalons/l4d line 07): the acceptance screen of one introduction, common to
  // both roles (the screen follows the side the API serves), so in no space; the one dynamic segment is the
  // INTRODUCTION's identifier; a child of "Invitations", reached from it, from "Demandes" and from "Mes candidatures".
  introductionInvitation: {
    fr: "mises-en-relation/invitations/[id]",
    en: "introductions/invitations/[id]",
  },
  // "Conversations" (17 §2.1, §4.7; L4F line 05, modele §8): the conversations of a member, common to both roles (a
  // brand's third page of "Mises en relation", a creator's second of "Mes relations"), so in no space. A thread has one
  // address per space of the member (RG135): the common one, then its own private one; the one dynamic segment is the
  // CONVERSATION's identifier. Both are children of the list.
  introductionConversations: {
    fr: "mises-en-relation/conversations",
    en: "introductions/conversations",
  },
  introductionConversation: {
    fr: "mises-en-relation/conversations/[id]",
    en: "introductions/conversations/[id]",
  },
  introductionConversationPrivate: {
    fr: "mises-en-relation/conversations/[id]/prive",
    en: "introductions/conversations/[id]/private",
  },
  // "Mon compte" (17 §6.0 to §6.4), common to both spaces: /fr/compte/* · /en/account/* (EC-15);
  // its page-menu (D74) holds the bare address, each page of the rubric a sub-path.
  accountHub: { fr: "compte", en: "account" },
  accountDetails: { fr: "compte/informations", en: "account/details" },
  // "Mon profil de marque" (17 §4.2, M2; EC-L2B-7) for a brand, "Mon profil" (17 §5.2, C2; L2D) for a creator
  accountProfile: { fr: "compte/profil", en: "account/profile" },
  // "Ce que voit une marque" (17 §5.2, C2; 07 RG104; L2G, commit 14): the creator reads his own card as served, a
  // child of the profile, nothing to enter; no query.
  accountProfilePreview: {
    fr: "compte/profil/apercu",
    en: "account/profile/preview",
  },
  // "Mes vérifications" (17 §5.3; E14.1; RUI-02): every network and its two levels, the second page of a
  // creator's rubric; no brand has it.
  accountVerifications: {
    fr: "compte/verifications",
    en: "account/verifications",
  },
  // "Faire vérifier mon compte" (17 §5.3, C3; L2E): the ownership journey of one network line, a child of
  // "Mes vérifications" (RUI-02); the network is the `network` of the query, never a segment (J4S-7).
  accountVerificationOwnership: {
    fr: "compte/profil/verification/propriete",
    en: "account/profile/verification/ownership",
  },
  // "Faire vérifier mon audience" (17 §5.3, C3; L2E, commit 19): the same, for the audience of the line.
  accountVerificationAudience: {
    fr: "compte/profil/verification/audience",
    en: "account/profile/verification/audience",
  },
  // "Contester une décision" (17 §5.3, C3; 08 RG77; L2F, commit 17): the contest of ONE refusal or withdrawal of
  // a creator, a child of the profile; the decision is the `request` or the `badge` of the query (an
  // identifier of the member's own, never a network account, EC-L2F-15).
  accountVerificationAppeal: {
    fr: "compte/profil/verification/contestation",
    en: "account/profile/verification/appeal",
  },
  // "Faire vérifier ma marque" (17 §4.2, M2 block 4; 06 RG49 to RG52; L2E, commit 20): the one request of a
  // brand, a child of the profile; the badge is the account's, so no network and no query (modele.md §6).
  accountBrandVerification: {
    fr: "compte/profil/marque-verifiee",
    en: "account/profile/verified-brand",
  },
  accountPreferences: { fr: "compte/preferences", en: "account/preferences" },
  accountSessions: { fr: "compte/sessions", en: "account/sessions" },
  accountData: { fr: "compte/donnees", en: "account/data" },
};

/**
 * "Campagnes" (17 §2.6, §4.3, §5.5; L3D-A §7): the list address and the record address are common to both
 * roles, the screen follows the real role (the pattern of PROFILE_ACCOUNT_PAGE): a brand's "Mes campagnes" and
 * its form, a creator's feed C5 and record C6. The keys keep the names of L3B; these two constants are what the
 * code of both roles reads, and neither page belongs to a space (PAGE_SPACES). The preview of a brand's own
 * campaign stays the brand's.
 */
export const CAMPAIGNS_PAGE =
  "advertiserCampaigns" as const satisfies MemberPage;
export const CAMPAIGN_PAGE = "advertiserCampaign" as const satisfies MemberPage;

/** The pages of "Créateurs", in the order of their sub-menu (D74): the search, then "Mes sélections". */
export const CREATORS_PAGES = [
  "advertiserCreators",
  "advertiserShortlists",
] as const satisfies readonly MemberPage[];

/**
 * The pages of "Mises en relation" a brand reaches, in the order of the column and of its page-menu (D74): the requests
 * (L4B, M6), then the invitations (L4D, line 08), then the conversations (L4F, line 05).
 */
export const RELATIONS_PAGES = [
  "advertiserRequests",
  "introductionInvitations",
  "introductionConversations",
] as const satisfies readonly MemberPage[];

/** The pages of a creator's "Mes relations" (17 §2.1, D74): the invitations, then the conversations. */
export const CREATOR_RELATIONS_PAGES = [
  "introductionInvitations",
  "introductionConversations",
] as const satisfies readonly MemberPage[];

/**
 * The pages of "mon compte", in the order of their navigation; its page-menu (accountHub, 17 §6.0)
 * is the page of the rubric, not one of them.
 */
export const ACCOUNT_PAGES = [
  "accountDetails",
  "accountPreferences",
  "accountSessions",
  "accountData",
] as const satisfies readonly MemberPage[];

export type AccountPage = (typeof ACCOUNT_PAGES)[number];

/**
 * The profile page of "mon compte", first of its rubric for both roles (L2B "Mon profil de marque",
 * M2; L2D "Mon profil", C2): the same address, the screen follows the real role (17 §2.6).
 */
export const PROFILE_ACCOUNT_PAGE =
  "accountProfile" as const satisfies MemberPage;

/** "Mes vérifications" (E14.1; RUI-02): after the profile in a creator's rubric, absent from a brand's. */
export const VERIFICATIONS_ACCOUNT_PAGE =
  "accountVerifications" as const satisfies MemberPage;

/** Every page of the rubric "mon compte" a member can have in its column. */
export type AccountSubPage =
  AccountPage | typeof PROFILE_ACCOUNT_PAGE | typeof VERIFICATIONS_ACCOUNT_PAGE;

/**
 * The pages that hang below another one in the column: "Mes vérifications" stays the active sub-entry
 * while a creator verifies an account or an audience, or contests a decision (RUI-02 to 04), the
 * profile for its preview and the verification of a brand. They are not entries of their own.
 */
export const PARENT_PAGES: Readonly<Partial<Record<MemberPage, MemberPage>>> = {
  introductionInvitation: "introductionInvitations",
  introductionConversation: "introductionConversations",
  introductionConversationPrivate: "introductionConversations",
  advertiserCampaign: "advertiserCampaigns",
  advertiserCampaignPreview: "advertiserCampaigns",
  creatorBrandPage: CAMPAIGNS_PAGE,
  creatorApplication: CAMPAIGNS_PAGE,
  advertiserSelectionRequest: "advertiserCreators",
  advertiserCreatorProfile: "advertiserCreators",
  advertiserShortlist: "advertiserShortlists",
  accountProfilePreview: PROFILE_ACCOUNT_PAGE,
  accountVerificationOwnership: VERIFICATIONS_ACCOUNT_PAGE,
  accountVerificationAudience: VERIFICATIONS_ACCOUNT_PAGE,
  accountVerificationAppeal: VERIFICATIONS_ACCOUNT_PAGE,
  accountBrandVerification: PROFILE_ACCOUNT_PAGE,
};

/** The name of the query parameter that carries the network of a verification journey (a reference-list code, never an identifier of an account). */
export const NETWORK_QUERY_PARAMETER = "network";

/** A network code as the reference list writes it: snake_case, at most 63 characters (0201). */
export function isNetworkCode(value: string): boolean {
  return value.length <= 63 && /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(value);
}

/**
 * The path of the ownership journey of a network, in the CURRENT language and without the prefix
 * (for the localized `Link`): the page, then the network as a query parameter. The query never
 * reaches `ops`: the collector sends the pathname only (J4S-7).
 */
export function ownershipJourneyHref(
  networkCode: string,
  locale: AppLocale,
): string {
  return `${memberPageHref("accountVerificationOwnership", locale)}?${NETWORK_QUERY_PARAMETER}=${networkCode}`;
}

/**
 * The path of the audience journey of a network, as `ownershipJourneyHref` writes the ownership one
 * (L2E, commit 19): the page, then the network as a query parameter that never reaches `ops`.
 */
export function audienceJourneyHref(
  networkCode: string,
  locale: AppLocale,
): string {
  return `${memberPageHref("accountVerificationAudience", locale)}?${NETWORK_QUERY_PARAMETER}=${networkCode}`;
}

/**
 * The step of a wizard in the address (RU-32; ruf/modele-archi.md §1): `?step=` carries a step number, or the review
 * under the word of its language (`verifier`, `review`). Nothing else ever goes into it (D60, RUF-S §5), and like the
 * network of a journey it never reaches `ops` (the collector sends the pathname only).
 */
export const STEP_QUERY_PARAMETER = "step";

/** A step of a wizard as the address names it: its number, or the review of the answers. */
export type WizardStepQuery = number | "review";

/** The word of the review in each language; both are read, the language's own is written. */
const REVIEW_QUERY_WORDS: Readonly<Record<AppLocale, string>> = {
  fr: "verifier",
  en: "review",
};

/** The value of `?step=` for a step, in a language. */
export function stepQueryOf(step: WizardStepQuery, locale: AppLocale): string {
  return step === "review" ? REVIEW_QUERY_WORDS[locale] : String(step);
}

/**
 * The step an address asks for, among `total` steps and the review; null for an absent or unreadable value (a number
 * out of range, a word of another kind), which counts as absent. `URLSearchParams.get` gives the first of repeated values.
 */
export function stepOfQuery(
  value: string | null | undefined,
  total: number,
): WizardStepQuery | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (Object.values(REVIEW_QUERY_WORDS).includes(value)) {
    return "review";
  }
  if (!/^[1-9][0-9]?$/.test(value)) {
    return null;
  }
  const step = Number(value);
  return step <= total ? step : null;
}

/**
 * The address of a step of a page, with its language prefix: what a plain link of the step points to. `segment` fills
 * the dynamic segment of a page that has one (the campaign's identifier as the API served it, RUG-A §1, §7).
 */
export function memberStepPath(
  page: MemberPage,
  locale: AppLocale,
  step: WizardStepQuery,
  segment?: string,
): string {
  return `${memberPagePath(page, locale, segment)}?${STEP_QUERY_PARAMETER}=${stepQueryOf(step, locale)}`;
}

/** The same address without the prefix, for the localized `Link`. */
export function memberStepHref(
  page: MemberPage,
  locale: AppLocale,
  step: WizardStepQuery,
  segment?: string,
): string {
  return `${memberPageHref(page, locale, segment)}?${STEP_QUERY_PARAMETER}=${stepQueryOf(step, locale)}`;
}

/**
 * The page of a network of the step of a wizard (D100, RG124): the address of the step, then `network=<code>`, the code
 * of the network as the reference lists it (`youtube`, then `youtube-2` for a second account). Never a handle, a link
 * or an identifier of a line goes into it (D60); like the step it never reaches `ops`.
 */
export function memberStepNetworkPath(
  page: MemberPage,
  locale: AppLocale,
  step: WizardStepQuery,
  networkParam: string,
): string {
  return `${memberStepPath(page, locale, step)}&${NETWORK_QUERY_PARAMETER}=${networkParam}`;
}

/** The same address without the prefix, for the localized `Link` (« Modifier » of « Mes réseaux », D107). */
export function memberStepNetworkHref(
  page: MemberPage,
  locale: AppLocale,
  step: WizardStepQuery,
  networkParam: string,
): string {
  return `${memberStepHref(page, locale, step)}&${NETWORK_QUERY_PARAMETER}=${networkParam}`;
}

/**
 * Where the creator came to a step of his profile from (D107, 07 RG152): « Mes réseaux », which the step then leads
 * back to. The same word in both languages, never an identifier; like the step it never reaches `ops`.
 */
export const PROFILE_ORIGIN_PARAMETER = "from";

export type ProfileOrigin = "networks";

const NETWORKS_ORIGIN: ProfileOrigin = "networks";

/**
 * The origin an address keeps: the one known word, on a screen that carries it (`applies`: steps 3 and 4 at moments 1
 * and 3). Null otherwise, and the address is then rewritten without it.
 */
export function profileOriginOf(
  value: string | null | undefined,
  applies: boolean,
): ProfileOrigin | null {
  return applies && value === NETWORKS_ORIGIN ? NETWORKS_ORIGIN : null;
}

/** The address of a step or of the page of a network, with its origin when it has one. */
export function withProfileOrigin(
  path: string,
  origin: ProfileOrigin | null,
): string {
  if (origin === null) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${PROFILE_ORIGIN_PARAMETER}=${origin}`;
}

/**
 * « Mes réseaux » without the language prefix, for the localized `Link` and router: at the section of a network when the
 * creator leaves its page (`#reseau-<code>`, the code the address of the step names it by, RG153).
 */
export function networksPageHref(
  locale: AppLocale,
  networkParam: string | null,
): string {
  const page = memberPageHref("accountVerifications", locale);
  return networkParam === null ? page : `${page}#reseau-${networkParam}`;
}

/** The names of the query parameter that carries the decision of a contest: a refusal's request, or a withdrawn badge (L2F, commit 17). */
export const APPEAL_REQUEST_PARAMETER = "request";
export const APPEAL_BADGE_PARAMETER = "badge";

/** A decision a creator contests: the refusal of a request, or the withdrawal of a badge, named by its own identifier. */
export type AppealTarget =
  | { kind: "refusal"; requestId: string }
  | { kind: "revocation"; badgeId: string };

/** The path of the contest of a decision, in the CURRENT language and without the prefix, the decision in the query. */
export function appealHref(target: AppealTarget, locale: AppLocale): string {
  const query =
    target.kind === "refusal"
      ? `${APPEAL_REQUEST_PARAMETER}=${target.requestId}`
      : `${APPEAL_BADGE_PARAMETER}=${target.badgeId}`;
  return `${memberPageHref("accountVerificationAppeal", locale)}?${query}`;
}

/**
 * The pages of "mon compte" a member reaches, in the order of the column and the page-menu: the
 * profile (the role decides which screen it holds), for a creator "Mes vérifications" (RUI-02),
 * then the pages common to both. Without a role, the pages common to both roles.
 */
export function accountPagesOf(role?: SignupDoor): readonly AccountSubPage[] {
  return role === "creator"
    ? [PROFILE_ACCOUNT_PAGE, VERIFICATIONS_ACCOUNT_PAGE, ...ACCOUNT_PAGES]
    : [PROFILE_ACCOUNT_PAGE, ...ACCOUNT_PAGES];
}

/**
 * The key of the label of a page of "mon compte" in the translation files (`account.nav.*`,
 * `account.hub.items.*`): the profile page is "Profil de marque" for a brand, "Mon profil" for a
 * creator, the others are the same for both.
 */
export function accountLabelKeyOf(
  page: AccountSubPage,
  role: SignupDoor,
): AccountSubPage | "accountProfileCreator" {
  return page === PROFILE_ACCOUNT_PAGE && role === "creator"
    ? "accountProfileCreator"
    : page;
}

/**
 * The pages a member reaches while a version of the terms waits for acceptance (05 RG28; 17 §6.7;
 * J7 A3): the rights of the person survive a refused version, so the blocking screen links to
 * them. apps/api exempts their routes from the terms gate; every other page shows the screen. The
 * page-menu of "mon compte" (D74) shows links only, so that a phone goes from one to the other.
 */
export const TERMS_EXEMPT_PAGES: readonly MemberPage[] = [
  "accountHub",
  "accountPreferences",
  "accountData",
];

/** Whether a page lets the member through while a version of the terms waits (05 RG28, J7 A3). */
export function isTermsExempt(page: MemberPage): boolean {
  return TERMS_EXEMPT_PAGES.includes(page);
}

/**
 * The space a page belongs to (17 §2.1): the brand space is the advertiser's, the creator space
 * the creator's; "mon compte" and the journey belong to none (null).
 */
const PAGE_SPACES: Readonly<Partial<Record<MemberPage, SignupDoor>>> = {
  advertiserHome: "advertiser",
  creatorHome: "creator",
  // CAMPAIGNS_PAGE and CAMPAIGN_PAGE are common to both roles (L3D-A §7): no space. The brand's preview of its
  // own campaign stays in its space, a creator is sent home.
  advertiserCampaignPreview: "advertiser",
  // The page of the brand of an open campaign is a creator's (RUI-05): a brand is sent home without a call.
  creatorBrandPage: "creator",
  // The application is a creator's (11 RG45): a brand is sent home without a call.
  creatorApplication: "creator",
  // « Mes candidatures » is a creator's too: a brand is sent home without a call.
  creatorApplications: "creator",
  // The brand's rubric of introductions and its requests (M6): a creator is sent home without a call.
  advertiserRelations: "advertiser",
  advertiserRequests: "advertiser",
  advertiserCreators: "advertiser",
  advertiserCreatorProfile: "advertiser",
  advertiserShortlists: "advertiser",
  advertiserShortlist: "advertiser",
  advertiserSelectionRequest: "advertiser",
};

export function spaceOf(page: MemberPage): SignupDoor | null {
  return PAGE_SPACES[page] ?? null;
}

/**
 * Where a member of `role` is sent from a page of the other space: the home of their own (17 §2.5,
 * 05 RG66, the space follows the real role, never the address typed); null when the page is theirs.
 */
export function spaceRedirectOf(
  page: MemberPage,
  role: SignupDoor,
): MemberPage | null {
  const space = spaceOf(page);
  return space === null || space === role ? null : homePageOf(role);
}

/** The one dynamic segment of a member address: the identifier of a campaign or a list, the alias of a card (17 §2.6). */
const DYNAMIC_SEGMENT = "[id]";

/** Whether a path (without its slashes) is the address a slug describes; `[id]` stands for any one segment. */
function slugMatches(slug: string, path: string): boolean {
  if (!slug.includes(DYNAMIC_SEGMENT)) {
    return slug === path;
  }
  const expected = slug.split("/");
  const found = path.split("/");
  return (
    expected.length === found.length &&
    expected.every((part, index) =>
      part === DYNAMIC_SEGMENT ? found[index] !== "" : part === found[index],
    )
  );
}

/**
 * The page a path of the CURRENT language leads to, without the locale prefix (the `usePathname`
 * of src/i18n/navigation.ts: "/compte/donnees"), or null for any other path.
 */
export function memberPageOfPath(
  pathname: string,
  locale: AppLocale,
): MemberPage | null {
  const slug = pathname.replace(/^\/+|\/+$/g, "");
  const pages = Object.keys(MEMBER_PAGE_SLUGS) as MemberPage[];
  return (
    pages.find((page) => slugMatches(MEMBER_PAGE_SLUGS[page][locale], slug)) ??
    null
  );
}

/** The slug of a page in a language, its dynamic segment filled by `segment` when it has one. */
function slugOf(page: MemberPage, locale: AppLocale, segment?: string): string {
  const slug = MEMBER_PAGE_SLUGS[page][locale];
  return segment === undefined ? slug : slug.replace(DYNAMIC_SEGMENT, segment);
}

/**
 * The identifier a path carries in its dynamic segment (the campaign of /campagnes/<id>), null for
 * a page without one: what the other language's link of the shell needs to point to the same campaign.
 */
export function memberPageSegmentOfPath(
  pathname: string,
  locale: AppLocale,
): string | null {
  const page = memberPageOfPath(pathname, locale);
  if (page === null) {
    return null;
  }
  const index = MEMBER_PAGE_SLUGS[page][locale]
    .split("/")
    .indexOf(DYNAMIC_SEGMENT);
  if (index < 0) {
    return null;
  }
  return pathname.replace(/^\/+|\/+$/g, "").split("/")[index] ?? null;
}

/**
 * The same page in another language, for the selector of the journey (R3g): the slug of `to`, the
 * dynamic segment of the current path carried over (the alias, the identifier) and the query kept
 * as it is, one rule for every page. Without the prefix, for the localized `Link`; null for a
 * path that is no member page.
 */
export function memberPageHrefInLanguage(
  pathname: string,
  from: AppLocale,
  to: AppLocale,
  search = "",
): string | null {
  const page = memberPageOfPath(pathname, from);
  if (page === null) {
    return null;
  }
  const segment = memberPageSegmentOfPath(pathname, from) ?? undefined;
  const query = search === "" || search.startsWith("?") ? search : `?${search}`;
  return `${memberPageHref(page, to, segment)}${query === "?" ? "" : query}`;
}

/**
 * The path of a page in a language, with its locale prefix (redirects, plain links); `segment`
 * fills the dynamic segment of a page that has one.
 */
export function memberPagePath(
  page: MemberPage,
  locale: AppLocale,
  segment?: string,
): string {
  return `/${locale}/${slugOf(page, locale, segment)}`;
}

/**
 * The path of a page in the CURRENT language, without the prefix: for the localized `Link` and
 * `useRouter` of src/i18n/navigation.ts, which add it. `segment` fills the dynamic segment of a
 * page that has one.
 */
export function memberPageHref(
  page: MemberPage,
  locale: AppLocale,
  segment?: string,
): string {
  return `/${slugOf(page, locale, segment)}`;
}

/** The home of a role's space (17 §2.5): the space follows the real role, never the door. */
export function homePageOf(role: SignupDoor): MemberPage {
  return role === "advertiser" ? "advertiserHome" : "creatorHome";
}

/** The sign-up page of a door, or the choice of door when none is chosen yet (05 RG3). */
export function signupPageOf(door: SignupDoor | null): MemberPage {
  if (door === null) {
    return "signupDoors";
  }
  return door === "advertiser" ? "signupAdvertiser" : "signupCreator";
}
