"use client";

// The shell of the member spaces (docs/mvp/17 §2.2, §2.3, §2.5; 02 §21.5; 20 §11.8), mounted once by
// (member)/(space)/layout.tsx: it stays in place across the pages of a space, the column is no
// longer rebuilt at each navigation. It reads the session (GET /v1/me) when it mounts AND at each
// change of path, without emptying the screen, so that the blocking terms screen (05 RG28) and a
// session closed elsewhere are seen at the next click; the pages receive the account through
// useMember() and never read it themselves (G9). The rules (page of a path, space required, entries,
// active entry, pages exempted from the terms) are pure functions of member-paths.ts and
// member-nav.ts; this file draws them. It also mounts the one announcer of the space (C29).
// One <nav> "Navigation principale", rendered once and restyled by CSS: a bar fixed at the bottom
// below lg, the list of the side column from lg (02 §21.5 point 3). After it, from lg, an aside
// "Your account" holds the state of the account and the foot (E01.0; RUB-B §1). The standalone pages
// (terms to accept, signed out, account deleted) show no navigation at all (20 §11.8). On the page of the
// profile, the column lists the steps of its wizard as the screen publishes them (D97 (2)); a step is the same page
// with another query, written in the history by the listener of the column (`useSamePageLinks`), as the segments.
import type { MeResponse } from "@influx/contracts/account";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { TermsGate } from "@/components/account/TermsGate";
import { AccountStateBlock } from "@/components/brand-profile/AccountStateBlock";
import {
  useBrandSummary,
  type BrandSummary,
} from "@/components/brand-profile/use-brand-summary";
import { CreatorAccountStateBlock } from "@/components/creator-profile/CreatorAccountStateBlock";
import {
  useCreatorSummary,
  type CreatorSummary,
} from "@/components/creator-profile/use-creator-summary";
import {
  ENTRY_TITLE_CLASSES,
  SPACE_SCREEN_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/components/auth/auth-classes";
import { readMe, signOut as closeSession } from "@/components/auth/member-auth";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { cn } from "@/components/ui/class-names";
import { LogOutIcon } from "@/components/ui/icons";
import type { Messages } from "@/i18n/messages";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { activePlaceOf, navItemsOf, subEntriesOf } from "@/lib/member-nav";
import {
  accountLabelKeyOf,
  homePageOf,
  isTermsExempt,
  memberPageHref,
  memberPageHrefInLanguage,
  memberPageOfPath,
  memberPagePath,
  spaceRedirectOf,
  type AccountSubPage,
  type MemberPage,
} from "@/lib/member-paths";
import { installErrorCollector } from "@influx/web-platform/error-collector";
import { MemberContext, type MemberContextValue } from "./member-context";
import {
  MemberNav,
  type MemberNavEntry,
  type MemberNavSteps,
} from "./MemberNav";
import {
  ASIDE_CLASSES,
  BRAND_LINK_CLASSES,
  COLUMN_CLASSES,
  FOOTER_CLASSES,
  HEADER_CLASSES,
  HEADER_LANGUAGE_CLASSES,
  IDENTITY_CLASSES,
  MAIN_CLASSES,
  NAV_ICON_CLASSES,
  NAV_PLACEHOLDER_CLASSES,
  NAV_PLACEHOLDER_LIST_CLASSES,
  SHELL_CLASSES,
  SKIP_LINK_CLASSES,
  SPACE_NAME_CLASSES,
} from "./shell-classes";
import { endArrival, isArrivalPending } from "./arrival";
import { AttentionBell } from "./AttentionBell";
import { useAttention, type AttentionRead } from "./use-attention";
import { AnnouncerProvider } from "./ui/Announcer";
import { AuthLayout } from "./ui/AuthLayout";
import { Button } from "./ui/Button";
import { buttonClasses } from "./ui/button-classes";
import { EmptyState } from "./ui/EmptyState";
import { Notice } from "./ui/Notice";
import { RoleBadge } from "./ui/RoleBadge";
import { Skeleton } from "./ui/Skeleton";
import { useSamePageLinks } from "./use-same-page-links";

type State =
  | { kind: "loading" }
  | { kind: "ready"; me: MeResponse }
  | { kind: "unavailable" }
  | { kind: "signedOut"; message: string | null }
  | { kind: "deleted" };

/** The labels of member.json: only the entries whose screen exists have one (TD2.2, TD2.3). */
type EntryWithLabel = keyof Messages["member"]["shell"]["nav"]["entries"];

/** The labels of the sub-entries of the rubrics other than "Compte" (L3F, commit 11: « Créateurs »). */
type SubPageWithLabel = keyof Messages["member"]["shell"]["nav"]["sub"];

/** Whether two publications of the steps say the same: a screen publishes at each rendering, the column redraws on a change. */
function sameSteps(
  one: MemberNavSteps | null,
  other: MemberNavSteps | null,
): boolean {
  if (one === null || other === null) {
    return one === other;
  }
  return (
    one.page === other.page &&
    one.label === other.label &&
    JSON.stringify(one.links) === JSON.stringify(other.links)
  );
}

export function MemberShell({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const page = memberPageOfPath(pathname, locale);
  const [state, setState] = useState<State>({ kind: "loading" });
  // Signed out or deleted: the page ends there, no later read brings the space back.
  const ended = useRef(false);

  // The state of a brand's profile, for the column and the home (17 §2.3, §2.4): read with the
  // session, at each page; the profile screen tells it every save.
  const brandProfile = useBrandSummary(
    state.kind === "ready" && state.me.role === "advertiser",
    pathname,
  );
  // The same for a creator (L2D, commit 15): the alias, the state and what is missing.
  const creatorProfile = useCreatorSummary(
    state.kind === "ready" && state.me.role === "creator",
    pathname,
  );

  // What awaits an answer, for the homes and the bell of the header (17 §6.5): one read, at each page and focus.
  const attention = useAttention(state.kind === "ready", pathname);

  // The steps of the profile's wizard, as its screen publishes them (D97 (2)): the column draws them on that page alone.
  const [profileSteps, setProfileSteps] = useState<MemberNavSteps | null>(null);
  const showProfileSteps = useCallback((steps: MemberNavSteps | null) => {
    setProfileSteps((held) => (sameSteps(held, steps) ? held : steps));
  }, []);

  // Browser errors of the connected space (D60, 02 §20.5); never on the landing.
  useEffect(() => installErrorCollector(), []);

  /** What a read of the session leads to: sign-in, the member's own space, unreadable, or ready. */
  const settle = useCallback(
    (result: RelayResult<MeResponse>) => {
      if (ended.current) {
        return;
      }
      if (result.kind === "unauthenticated") {
        // 17 §2.3, "Session expirée": back to the sign-in page.
        router.replace(memberPageHref("signIn", locale));
        return;
      }
      if (result.kind !== "ok") {
        setState({ kind: "unavailable" });
        return;
      }
      // 17 §2.5, 05 RG66: the space follows the real role, never the address.
      const redirect =
        page === null ? null : spaceRedirectOf(page, result.data.role);
      if (redirect !== null) {
        router.replace(memberPageHref(redirect, locale));
        return;
      }
      setState({ kind: "ready", me: result.data });
    },
    [page, router, locale],
  );

  // At the mount and at each change of page or language: the session and the terms read again.
  // A read overtaken by the next navigation is dropped.
  useEffect(() => {
    let current = true;
    void readMe().then((result) => {
      if (current) {
        settle(result);
      }
    });
    return () => {
      current = false;
    };
  }, [settle]);

  /** Reads the account again (a page changed it, the terms were accepted, "Réessayer"). */
  const load = useCallback(async () => {
    settle(await readMe());
  }, [settle]);

  const signedOut = useCallback((message: string | null) => {
    ended.current = true;
    setState({ kind: "signedOut", message });
  }, []);

  const accountDeleted = useCallback(() => {
    ended.current = true;
    setState({ kind: "deleted" });
  }, []);

  const signOut = useCallback(async () => {
    // The cookie is cleared by apps/api even when the session is already unknown.
    const result = await closeSession();
    if (result.kind === "failed") {
      setState({ kind: "unavailable" });
      return;
    }
    signedOut(null);
  }, [signedOut]);

  // 17 §2.2: after a navigation, the focus goes to the h1 of the new page. Not at the first load,
  // where the first Tab must reach the skip link (18 TD5.3).
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) {
      return;
    }
    shownPath.current = pathname;
    const title = mainRef.current?.querySelector("h1");
    if (title instanceof HTMLElement) {
      if (!title.hasAttribute("tabindex")) {
        title.tabIndex = -1;
      }
      title.focus();
    }
  }, [pathname]);

  // RUE-A §4 (17 §3.5): straight from the journey, the h1 of the home takes the focus once the page draws it, which
  // a screen reader reads. The flag is spent at the focus, or when the space ends without a page.
  const ready = state.kind === "ready";
  useEffect(() => {
    if (!isArrivalPending() || !ready) {
      return;
    }
    const main = mainRef.current;
    if (main === null) {
      endArrival();
      return;
    }
    const focusTitle = (): boolean => {
      const title = main.querySelector("h1");
      if (!(title instanceof HTMLElement)) {
        return false;
      }
      endArrival();
      if (!title.hasAttribute("tabindex")) {
        title.tabIndex = -1;
      }
      title.focus();
      return true;
    };
    if (focusTitle()) {
      return;
    }
    const observer = new MutationObserver(() => {
      if (focusTitle()) {
        observer.disconnect();
      }
    });
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [ready]);

  if (state.kind === "signedOut") {
    return <SignedOutPage message={state.message} />;
  }
  if (state.kind === "deleted") {
    return <DeletedPage />;
  }
  if (
    state.kind === "ready" &&
    state.me.termsToAccept !== null &&
    (page === null || !isTermsExempt(page))
  ) {
    // 05 RG28, 17 §6.7: the blocking screen, before any page, without navigation.
    return (
      <TermsGate
        termsToAccept={state.me.termsToAccept}
        onAccepted={load}
        onRefused={signedOut}
      />
    );
  }

  return (
    <AnnouncerProvider>
      <Frame
        me={state.kind === "ready" ? state.me : null}
        page={page}
        onSignOut={signOut}
        mainRef={mainRef}
        busy={state.kind === "loading"}
        brandProfile={brandProfile}
        creatorProfile={creatorProfile}
        attention={attention}
        profileSteps={profileSteps}
      >
        {state.kind === "ready" ? (
          <SpaceContext
            me={state.me}
            refresh={load}
            signOut={signOut}
            signedOut={signedOut}
            accountDeleted={accountDeleted}
            brandProfile={brandProfile}
            creatorProfile={creatorProfile}
            attention={attention}
            showProfileSteps={showProfileSteps}
          >
            {children}
          </SpaceContext>
        ) : state.kind === "unavailable" ? (
          <Unavailable
            onRetry={() => {
              setState({ kind: "loading" });
              void load();
            }}
          />
        ) : (
          <Loading />
        )}
      </Frame>
    </AnnouncerProvider>
  );
}

/** The session handed to the pages (useMember()), once read and the terms settled. */
function SpaceContext({
  children,
  ...member
}: MemberContextValue & { children: ReactNode }) {
  const {
    me,
    refresh,
    signOut,
    signedOut,
    accountDeleted,
    brandProfile,
    creatorProfile,
    attention,
    showProfileSteps,
  } = member;
  const value = useMemo(
    () => ({
      me,
      refresh,
      signOut,
      signedOut,
      accountDeleted,
      brandProfile,
      creatorProfile,
      attention,
      showProfileSteps,
    }),
    [
      me,
      refresh,
      signOut,
      signedOut,
      accountDeleted,
      brandProfile,
      creatorProfile,
      attention,
      showProfileSteps,
    ],
  );
  return <MemberContext value={value}>{children}</MemberContext>;
}

/**
 * The frame of the space: skip link, header (head of the column from lg), the main navigation once
 * the account is known, the aside of the account (its state, then the foot of the column), then
 * <main>. `me` null: loading or unreadable, the frame stands without navigation nor aside (17
 * §2.3, states of the template).
 */
function Frame({
  me,
  page,
  onSignOut,
  mainRef,
  busy,
  brandProfile,
  creatorProfile,
  attention,
  profileSteps,
  children,
}: {
  me: MeResponse | null;
  page: MemberPage | null;
  onSignOut: () => Promise<void>;
  mainRef: RefObject<HTMLElement | null>;
  busy: boolean;
  brandProfile: BrandSummary;
  creatorProfile: CreatorSummary;
  attention: AttentionRead;
  profileSteps: MemberNavSteps | null;
  children: ReactNode;
}) {
  const t = useTranslations("member.shell");
  const tAuth = useTranslations("auth");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const [signingOut, setSigningOut] = useState(false);
  // A step of a wizard in the column (the same page with another query) is written in the history, before the
  // router's own handler (D97 (2)); every other link of the column stays the router's.
  const column = useRef<HTMLDivElement>(null);
  useSamePageLinks(column, "[data-member-steps]");

  // "Compte" and "Créateurs" have sub-entries: those of "Compte" are labelled by its pages, the others by nav.sub.
  const entries: MemberNavEntry[] =
    me === null
      ? []
      : navItemsOf(me.role).map((item) => ({
          entry: item.entry,
          page: item.page,
          href: memberPageHref(item.page, locale),
          label: t(`nav.entries.${item.entry as EntryWithLabel}`),
          subEntries: subEntriesOf(item.entry, me.role).map((sub) => ({
            page: sub,
            href: memberPageHref(sub, locale),
            label:
              item.entry === "account"
                ? tAccount(
                    `nav.${accountLabelKeyOf(sub as AccountSubPage, me.role)}`,
                  )
                : t(`nav.sub.${sub as SubPageWithLabel}`),
          })),
        }));

  async function leave() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className={SHELL_CLASSES}>
      <a href="#main" className={SKIP_LINK_CLASSES}>
        {t("skipToContent")}
      </a>
      <div ref={column} className={COLUMN_CLASSES}>
        <header className={HEADER_CLASSES}>
          {me === null ? (
            <Link href="/" className={BRAND_LINK_CLASSES}>
              <BrandLogo label={tAuth("brand")} priority size="sm" />
            </Link>
          ) : (
            <Link
              href={memberPageHref(homePageOf(me.role), locale)}
              className={BRAND_LINK_CLASSES}
            >
              <BrandLogo label={tAuth("brand")} priority size="sm" />
            </Link>
          )}
          {me === null ? null : (
            <>
              {/* Under breakpoint-header the role is one word, so that the header holds on one line at 320 px with the bell (17 §2.2). */}
              <span className="contents max-header:hidden">
                <RoleBadge
                  role={me.role}
                  label={t(`space.${me.role}`)}
                  className={SPACE_NAME_CLASSES}
                />
              </span>
              <span className="hidden max-header:contents">
                <RoleBadge
                  role={me.role}
                  label={t(`space.${me.role}Short`)}
                  className={SPACE_NAME_CLASSES}
                />
              </span>
            </>
          )}
          {me === null ? null : (
            <AttentionBell state={attention.state} onRetry={attention.reload} />
          )}
          <LanguageLinks page={page} className={HEADER_LANGUAGE_CLASSES} />
        </header>
        {me === null ? (
          <div aria-hidden="true" className={NAV_PLACEHOLDER_CLASSES}>
            <div className={NAV_PLACEHOLDER_LIST_CLASSES} />
          </div>
        ) : (
          <MemberNav
            label={t("nav.label")}
            entries={entries}
            place={activePlaceOf(page)}
            steps={profileSteps}
            LinkComponent={Link}
          />
        )}
        {me === null ? null : (
          <aside aria-label={t("accountState.label")} className={ASIDE_CLASSES}>
            <AccountStateBlock state={brandProfile.state} />
            <CreatorAccountStateBlock state={creatorProfile.state} />
            <div className={FOOTER_CLASSES}>
              <LanguageLinks page={page} />
              <p className={IDENTITY_CLASSES}>
                {tAuth("home.signedInAs", { email: me.email })}
              </p>
              <Button
                variant="secondary"
                icon={
                  <LogOutIcon aria-hidden="true" className={NAV_ICON_CLASSES} />
                }
                busy={signingOut}
                busyLabel={tAuth("logout.busy")}
                onClick={() => void leave()}
              >
                {t("footer.signOut")}
              </Button>
            </div>
          </aside>
        )}
      </div>
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        data-member-main=""
        aria-busy={busy || undefined}
        className={MAIN_CLASSES}
      >
        {children}
      </main>
    </div>
  );
}

/**
 * The page in the other language (the selector of the journey, 17 §3.1): a link, never a button
 * (it changes the address) and not a landmark, so that the space keeps a single <nav> (18 TD5.1),
 * drawn as the secondary pill (E01.0-S05, CA06). In the header below lg and in the foot of the
 * column from lg; the CSS shows one of the two.
 */
function LanguageLinks({
  page,
  className,
}: {
  page: MemberPage | null;
  className?: string;
}) {
  if (page === null) {
    return null;
  }
  // The query is read from the address, which asks for a boundary: until it is read, the links
  // lead to the page without its query (R3g).
  return (
    <Suspense fallback={<LanguageLinkItems className={className} search="" />}>
      <LanguageLinksWithQuery className={className} />
    </Suspense>
  );
}

function LanguageLinksWithQuery({ className }: { className?: string }) {
  const search = useSearchParams().toString();
  return <LanguageLinkItems className={className} search={search} />;
}

/**
 * One rule for every page (R3g): the slug of the other language, the dynamic segment (alias,
 * identifier) of the current path and its query carried over, never the `[id]` of the slug.
 */
function LanguageLinkItems({
  className,
  search,
}: {
  className?: string;
  search: string;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const pathname = usePathname();
  return routing.locales
    .filter((other) => other !== locale)
    .map((other) => {
      const href = memberPageHrefInLanguage(pathname, locale, other, search);
      return href === null ? null : (
        <Link
          key={other}
          href={href}
          locale={other}
          lang={other}
          hrefLang={other}
          className={cn(buttonClasses("secondary", "md"), className)}
        >
          {t(`language.${other}`)}
        </Link>
      );
    });
}

/** 17 §2.3, "Chargement": the frame without navigation, the placeholder of C09, its label read (RUE-B §6). */
function Loading() {
  const t = useTranslations("auth");
  return (
    <div className={SPACE_SCREEN_CLASSES}>
      <Skeleton shape="line" count={3} label={t("home.loading")} />
    </div>
  );
}

/** 17 §2.3, "Session illisible": the frame without navigation, the message of C08, "Réessayer" (RUE-B §6). */
function Unavailable({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("account");
  return (
    <div className={SPACE_SCREEN_CLASSES}>
      <EmptyState
        kind="error"
        title={t("unavailable")}
        live
        action={
          <Button variant="secondary" onClick={onRetry}>
            {t("retry")}
          </Button>
        }
      />
    </div>
  );
}

/**
 * A standalone page (20 §11.8; RUE-B §6): the layout of the entry (C50), INFLUXX and no navigation, one column and its
 * card from 640 px; its title, 20 px 700, takes the focus.
 */
function StandalonePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  return (
    <AuthLayout width="form" brand={{ label: t("brand"), href: `/${locale}` }}>
      <h1 ref={titleRef} tabIndex={-1} className={ENTRY_TITLE_CLASSES}>
        {title}
      </h1>
      {children}
    </AuthLayout>
  );
}

function SignedOutPage({ message }: { message: string | null }) {
  const t = useTranslations("account.signedOut");
  const locale = useLocale();
  return (
    <StandalonePage title={t("title")}>
      {message === null ? null : <Notice tone="info">{message}</Notice>}
      <a href={memberPagePath("signIn", locale)} className={TEXT_LINK_CLASSES}>
        {t("signInAgain")}
      </a>
    </StandalonePage>
  );
}

/** D72: the account is gone, the session with it; the page offers the landing, nothing else. */
function DeletedPage() {
  const t = useTranslations("account.data.deleted");
  const locale = useLocale();
  return (
    <StandalonePage title={t("title")}>
      <Notice tone="info">{t("text")}</Notice>
      <a href={`/${locale}`} className={TEXT_LINK_CLASSES}>
        {t("home")}
      </a>
    </StandalonePage>
  );
}
