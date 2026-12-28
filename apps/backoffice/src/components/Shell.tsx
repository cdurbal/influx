"use client";

// The frame of every screen behind the session (docs/mvp/17b §1.4, §1.7, §3.14.a; 02 §21.5 points 1
// and 8; 15 RG107; 21 J3S-6), mounted once by (app)/layout.tsx: it stays in place across the pages,
// the rail is no longer rebuilt at each navigation. GET /v1/bo/me is read when it mounts AND at each
// change of path, without emptying the screen: no session ⇒ back to sign-in; the permanent banners
// are read from apps/api at every page, never from the address bar: the environment, always written,
// and its sending mode outside production (16 RG118, D70), the recovery-code session (J3S-6) and the
// degraded dual control while there are not two distinct active admins (15 RG107, CA71). The pages
// receive the session through useMe() and never read it themselves (G9).
// One <nav> "Navigation principale", restyled by CSS: the rail from lg, a compact horizontal list
// from md to lg; a window too small (bo-small:, tokens-backoffice.css) shows the "poste de travail"
// screen instead, without business content (F7): C67 (ui/SmallScreenGuard.tsx) wraps the frame, which
// is not mounted on arrival in such a window, and is kept hidden when it holds a claim or a typing
// (RU-20, D88). The entries a role sees and the entry of a path
// are pure functions of bo-nav.ts, drawn by BoNav.tsx with the screens of the active entry as its
// sub-entries (D74), those of « Files » shown on the dashboard too (D109); the admin entry is absent
// for an agent, the server refuses those screens anyway (CA63). The counters of the queues are read
// here alone (useQueueOverviewRead) and handed to the rail and to the screens. The shell also holds the
// breadcrumb of every screen but the dashboard (BoCrumbs), the shortcuts `g` then a letter and their
// list (BoShortcuts), and the one live region of the page (C29).
import type { BackofficeMeResponse } from "@influx/contracts/backoffice-auth";
import Link from "next/link";
import { AuthHeader } from "./AuthHeader";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMountHold } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import { installErrorCollector } from "@influx/web-platform/error-collector";
import {
  BRAND_CLASSES,
  HELP_CLASSES,
  SCREEN_CLASSES,
  TEXT_BUTTON_CLASSES,
} from "./auth-classes";
import { readMe, signOut } from "./backoffice-auth";
import {
  activePlaceOf,
  crumbsOf,
  goTargetsOf,
  navItemsOf,
  railCountersOf,
} from "./bo-nav";
import { BoCrumbs } from "./BoCrumbs";
import { BoNav } from "./BoNav";
import { BrandLogo } from "./BrandLogo";
import {
  BoShortcutsDialog,
  ScreenKeysContext,
  useShellShortcuts,
  type ScreenKeys,
} from "./BoShortcuts";
import { threadOfPath } from "./agent-conversations-view";
import { ErrorNotice } from "./ErrorNotice";
import { AnnouncerProvider } from "./ui/Announcer";
import { Button } from "./ui/Button";
import { LogOutIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";
import { SmallScreenGuard } from "./ui/SmallScreenGuard";
import {
  QueueOverviewContext,
  useQueueOverview,
  useQueueOverviewRead,
} from "./use-queue-overview";
import {
  BAND_CLASSES,
  BANNERS_CLASSES,
  BRAND_LINK_CLASSES,
  ENV_NAME_CLASSES,
  envBarClasses,
  FOOT_ICON_CLASSES,
  FOOT_KEY_CLASSES,
  FRAME_CLASSES,
  IDENTITY_CLASSES,
  mainClasses,
  PRODUCT_CLASSES,
  RAIL_CLASSES,
  RAIL_FOOT_CLASSES,
  RAIL_HEAD_CLASSES,
  SKIP_LINK_CLASSES,
  SMALL_IDENTITY_CLASSES,
  SMALL_MODE_CLASSES,
  smallEnvBarClasses,
  ZONE_CLASSES,
} from "./shell-classes";

const MeContext = createContext<BackofficeMeResponse | null>(null);

/** The session of the screen; only inside <Shell>. */
export function useMe(): BackofficeMeResponse {
  const me = useContext(MeContext);
  if (me === null) {
    throw new Error("useMe outside <Shell>");
  }
  return me;
}

/** What a page says of itself in the breadcrumb: its own step, and the object it belongs to. */
type PageCrumb = {
  page: string;
  parent: { text: string; href: string } | null;
};

const PageCrumbContext = createContext<(crumb: PageCrumb | null) => void>(
  () => undefined,
);

/**
 * A page that names itself as the last step of the breadcrumb, while it is mounted; `parentText` and `parentHref`
 * name the object it belongs to, before it (the brand of a campaign, E17.1).
 */
export function usePageCrumb(
  label: string | null,
  parentText: string | null = null,
  parentHref: string | null = null,
): void {
  const name = useContext(PageCrumbContext);
  useEffect(() => {
    name(
      label === null
        ? null
        : {
            page: label,
            parent:
              parentText === null || parentHref === null
                ? null
                : { text: parentText, href: parentHref },
          },
    );
    return () => name(null);
  }, [name, label, parentText, parentHref]);
}

type State =
  | { kind: "loading" }
  | { kind: "ready"; me: BackofficeMeResponse }
  | { kind: "unavailable" }
  | { kind: "signedOut" };

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  // Signed out: the page ends there, no later read brings the frame back.
  const ended = useRef(false);
  // The counters of the queues, once the session is there, at each path (modele-archi.md §1).
  const overview = useQueueOverviewRead(state.kind === "ready", pathname);

  // Browser errors of the connected space (D60, 02 §20.5).
  useEffect(() => installErrorCollector(), []);

  // At the mount and at each change of path (02 §21.5 point 1): the session and the banners read
  // again, the screen kept meanwhile. A read overtaken by the next navigation is dropped.
  useEffect(() => {
    let current = true;
    void readMe().then((result) => {
      if (!current || ended.current) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setState(
        result.kind === "ok"
          ? { kind: "ready", me: result.data }
          : { kind: "unavailable" },
      );
    });
    return () => {
      current = false;
    };
  }, [router, pathname]);

  useEffect(() => {
    if (state.kind === "signedOut") {
      titleRef.current?.focus();
    }
  }, [state.kind]);

  const leave = useCallback(async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const result = await signOut();
      if (result.kind === "failed") {
        setState({ kind: "unavailable" });
        return;
      }
      ended.current = true;
      setState({ kind: "signedOut" });
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const brand = (
    <p className={BRAND_CLASSES}>
      <BrandLogo
        label={messages.brand}
        priority
        className="h-6 w-auto object-contain"
      />
    </p>
  );

  if (state.kind === "loading") {
    return (
      <main id="main" className={SCREEN_CLASSES} aria-busy="true">
        {brand}
        <p role="status" className={HELP_CLASSES}>
          {messages.common.loading}
        </p>
      </main>
    );
  }
  if (state.kind === "unavailable") {
    return (
      <main id="main" className={SCREEN_CLASSES}>
        {brand}
        <ErrorNotice>{messages.session.ended}</ErrorNotice>
        <Link href="/" className={TEXT_BUTTON_CLASSES}>
          {messages.logout.signInAgain}
        </Link>
      </main>
    );
  }
  if (state.kind === "signedOut") {
    return (
      <main id="main" className={SCREEN_CLASSES}>
        <AuthHeader title={messages.logout.done} titleRef={titleRef} />
        <Link href="/" className={TEXT_BUTTON_CLASSES}>
          {messages.logout.signInAgain}
        </Link>
      </main>
    );
  }

  const { me } = state;
  const signOutButton = (
    <Button
      variant="secondary"
      icon={<LogOutIcon className={FOOT_ICON_CLASSES} />}
      busy={busy}
      busyLabel={messages.logout.busy}
      onClick={() => void leave()}
    >
      {messages.shell.signOut}
    </Button>
  );
  const words = messages.shell.workstationOnly;
  return (
    <MeContext.Provider value={me}>
      <QueueOverviewContext.Provider value={overview}>
        <AnnouncerProvider>
          <SmallScreenGuard
            path={pathname}
            band={<SmallEnvironmentBar me={me} />}
            title={words.title}
            body={words.body}
            unopened={words.unopened}
            kept={words.kept}
            action={signOutButton}
          >
            <Frame me={me} pathname={pathname} signOutButton={signOutButton}>
              {children}
            </Frame>
          </SmallScreenGuard>
        </AnnouncerProvider>
      </QueueOverviewContext.Provider>
    </MeContext.Provider>
  );
}

/**
 * Who is signed in, as the band writes it: the first name of the session (RUD-01, E04-Q07: « Prénom ·
 * rôle », no initial is served), its address when the account has none.
 */
function signedInName(me: BackofficeMeResponse): string {
  return me.displayName ?? me.email;
}

/** Bar 1 of the band: the environment, always written, then who is signed in and as what. */
function EnvironmentBar({ me }: { me: BackofficeMeResponse }) {
  const { environment } = me;
  const production = environment.name === "production";
  return (
    <div className={envBarClasses(production)}>
      <p>
        <span className={ENV_NAME_CLASSES}>
          {messages.shell.environment[environment.name]}
        </span>
        {environment.name === "production"
          ? null
          : ` — ${messages.environmentBanner(environment.name, environment.brevoMode)}`}
      </p>
      <p className={IDENTITY_CLASSES}>
        {messages.shell.identity(signedInName(me), me.role)}
      </p>
    </div>
  );
}

/**
 * The band of the window too small (E19.1): the environment and the product, who is signed in at
 * their right, then the sending mode outside production, on a line of its own.
 */
function SmallEnvironmentBar({ me }: { me: BackofficeMeResponse }) {
  const { environment } = me;
  return (
    <div className={smallEnvBarClasses(environment.name === "production")}>
      <p>
        <span className={ENV_NAME_CLASSES}>
          {messages.shell.environment[environment.name]}
        </span>
        {messages.shell.afterEnvironment(
          `${messages.shell.name} ${messages.shell.product}`,
        )}
      </p>
      <p className={SMALL_IDENTITY_CLASSES}>
        {messages.shell.identity(signedInName(me), me.role)}
      </p>
      {environment.name === "production" ? null : (
        <p className={SMALL_MODE_CLASSES}>
          {messages.environmentBanner(environment.name, environment.brevoMode)}
        </p>
      )}
    </div>
  );
}

/**
 * The workstation frame: skip link, head band, the rail (a strip from md to lg) holding the
 * sub-entries of the active entry and its foot, then <main> under its breadcrumb. The focus goes to
 * the h1 of the new page after a navigation (17b §1.7), not at the first load, where the first Tab
 * must reach the skip link.
 */
function Frame({
  me,
  pathname,
  signOutButton,
  children,
}: {
  me: BackofficeMeResponse;
  pathname: string;
  signOutButton: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  // RU-20: whatever is typed in the page (the event rises from any field, a native dialog included)
  // keeps it mounted behind C67, until the next page.
  const [typed, setTyped] = useState(false);
  const [typedPath, setTypedPath] = useState(pathname);
  if (typedPath !== pathname) {
    setTypedPath(pathname);
    setTyped(false);
  }
  useMountHold(typed);
  const items = navItemsOf(me.role);
  const targets = goTargetsOf(items);
  const { overview, failed, documents, flashed } = useQueueOverview();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [screenKeys, setScreenKeys] = useState<ScreenKeys | null>(null);
  const [crumb, setCrumb] = useState<PageCrumb | null>(null);
  useShellShortcuts(
    targets,
    (href) => router.push(href),
    () => setShortcutsOpen(true),
  );
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) {
      return;
    }
    shownPath.current = pathname;
    const main = mainRef.current;
    if (main === null) {
      return;
    }
    // The screen may draw its h1 after the path changed (a suspended page, a first read): the
    // focus waits for it, and gives up at the next navigation.
    const focusTitle = (): boolean => {
      const title = main.querySelector("h1");
      if (!(title instanceof HTMLElement)) {
        return false;
      }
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
  }, [pathname]);

  const factor = me.secondFactor;
  return (
    <div className={FRAME_CLASSES}>
      <a href="#main" className={SKIP_LINK_CLASSES}>
        {messages.nav.skip}
      </a>
      <header className={BAND_CLASSES}>
        <EnvironmentBar me={me} />
        {factor.method === "recovery_code" || !me.peerControlAvailable ? (
          <div className={BANNERS_CLASSES}>
            {factor.method === "recovery_code" ? (
              <Notice tone="warning">
                {messages.recoveryBanner(factor.recoveryCodesLeft)}
              </Notice>
            ) : null}
            {me.peerControlAvailable ? null : (
              <Notice tone="info">{messages.peerControlBanner}</Notice>
            )}
          </div>
        ) : null}
      </header>
      <aside className={RAIL_CLASSES}>
        <div className={RAIL_HEAD_CLASSES}>
          <Link href="/accueil" className={BRAND_LINK_CLASSES}>
            <BrandLogo
              label={messages.shell.name}
              priority
              className="h-5 w-auto object-contain"
            />
            <span className={PRODUCT_CLASSES}>{messages.shell.product}</span>
          </Link>
        </div>
        <BoNav
          items={items}
          place={activePlaceOf(pathname)}
          // A failed read leaves the whole rail, without a number.
          counters={
            failed || overview === null
              ? undefined
              : railCountersOf(overview, documents)
          }
          flashed={flashed}
          LinkComponent={Link}
        />
        <div className={RAIL_FOOT_CLASSES}>
          <Button
            variant="text"
            icon={
              <kbd className={FOOT_KEY_CLASSES}>
                {messages.shell.help.helpKey}
              </kbd>
            }
            aria-haspopup="dialog"
            onClick={() => setShortcutsOpen(true)}
          >
            {messages.shell.shortcuts}
          </Button>
          {signOutButton}
        </div>
      </aside>
      {/* The work zone (D92): presentation only, it scrolls from lg so that the window does not. */}
      <div className={ZONE_CLASSES}>
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className={mainClasses(threadOfPath(pathname) !== null)}
          onInput={() => setTyped(true)}
        >
          <BoCrumbs
            crumbs={crumbsOf(pathname, items, { ...crumb })}
            LinkComponent={Link}
          />
          <ScreenKeysContext.Provider value={setScreenKeys}>
            <PageCrumbContext.Provider value={setCrumb}>
              {children}
            </PageCrumbContext.Provider>
          </ScreenKeysContext.Provider>
        </main>
      </div>
      <BoShortcutsDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        targets={targets}
        screenKeys={screenKeys}
      />
    </div>
  );
}
