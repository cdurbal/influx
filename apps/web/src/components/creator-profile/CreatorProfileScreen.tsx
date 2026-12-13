"use client";

// "Mon profil" of a creator (docs/mvp/17 §5.2, C2; 07 RG1, RG4, RG8 to RG10, RG27, RG111, RG112; RU-32; D97 (1), (4);
// jalons/ruf, commits 02 to 07, fix-11, fix-12, modele-archi.md §1, modele-ux.md §1 to §3, §5): three moments, held
// from one gesture of navigation to the next (`heldScreenOf`): the wizard of five steps (E03.1 to E03.5) in the frame
// C41 and its review, now the preview with what is missing (moment 1); « Mon profil », the preview with a « Modifier »
// per step (moment 2, in place of E03.6 and E03.7); a step changed alone (moment 3, E03.8). The step is in the address
// (`?step=`, written by `history` and read by `useSearchParams`, the page reloading nothing); a draft without one opens
// on its first step still incomplete; the focus and an announcement follow each change of screen. Every hook
// lives here, above the screens, so that a change of step loses nothing (each `flush()` sends what its pause still
// holds). This file draws; the state is the hooks', the rules creator-profile-steps.ts, creator-profile-view.ts and
// apps/api. The page of a creator: a brand reaches its own screen, whatever the address. The screen publishes to the
// column the steps it resolves (D97 (2)), so that the column never resolves a step by itself. No amount, rate, net or
// price (D78, D48). Steps 3 and 4 have two faces (D100, RUH-11b; D107, RUH-R6c): the list of the networks and the page of
// one of them, chosen by `&network=<code>` of the address, resolved here once the lines are read (`networkAddressOf`);
// opening a page is not changing step (the key of the screen, the column and the announcements stay those of the step).
// Come from « Mes réseaux » (`&from=networks`, D107, RG152, RG153), these two steps keep that origin from the list to a
// page and back, lead back there once the pause has its answer, and drop it at any change of step.
import { notFound, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useOnline } from "@/components/auth/use-online";
import {
  ACCOUNT_BACK_LINK_CLASSES,
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import {
  PROFILE_PAGE_CLASSES,
  SECTION_FIELDSET_CLASSES,
} from "@/components/brand-profile/brand-profile-classes";
import { formatSavedTime } from "@/components/brand-profile/brand-profile-view";
import { useMember } from "@/components/member/member-context";
import {
  leaveOutcomeOf,
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import { useLeavingPage } from "@/components/member/use-leaving-page";
import { useSamePageLinks } from "@/components/member/use-same-page-links";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import type { SaveStatusProps } from "@/components/member/ui/SaveStatus";
import { Wizard } from "@/components/member/ui/Wizard";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { useCreatorVerification } from "@/components/verification/use-creator-verification";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  memberPageHref,
  memberPagePath,
  memberStepNetworkPath,
  memberStepPath,
  NETWORK_QUERY_PARAMETER,
  networksPageHref,
  PROFILE_ORIGIN_PARAMETER,
  profileOriginOf,
  STEP_QUERY_PARAMETER,
  stepOfQuery,
  stepQueryOf,
  withProfileOrigin,
} from "@/lib/member-paths";
import { AudienceFields } from "./CreatorAudienceFields";
import { CreatorMyProfile, ProfileStateBadge } from "./CreatorMyProfile";
import { NetworksFields } from "./CreatorNetworksFields";
import { OfferFields } from "./CreatorOfferFields";
import { PortfolioFields } from "./CreatorPortfolioFields";
import {
  EditorialFields,
  PresentationFields,
  type CreatorFieldsProps,
} from "./CreatorProfileFields";
import { PublicationRefusal } from "./CreatorPublicationNotices";
import { CreatorVisibility } from "./CreatorVisibility";
import { focusWhenReady } from "./focus-when-ready";
import {
  hasNetworkPages,
  networkAddressOf,
  networkParamOf,
  pageHandleOf,
} from "./creator-networks-view";
import {
  bandLabelOf,
  creatorOptionsOf,
  networkOptionsOf,
} from "./creator-profile-options";
import {
  columnStepsOf,
  CREATOR_STEPS,
  heldScreenOf,
  minutesLeftOf,
  missingOfStep,
  queryOfScreen,
  stepStatesOf,
  stepsToCompleteOf,
  type CreatorScreen,
  type CreatorStep,
  type HeldScreen,
} from "./creator-profile-steps";
import {
  creatorSummaryOf,
  isEditable,
  type RequiredCode,
} from "./creator-profile-view";
import {
  controlOfMissing,
  mainLineOf,
  networkDestinationOfMissing,
} from "./creator-review-view";
import { useCreatorAudience } from "./use-creator-audience";
import { useCreatorNetworks } from "./use-creator-networks";
import { useNetworkChecks } from "./use-network-checks";
import { useCreatorPortfolio } from "./use-creator-portfolio";
import {
  useCreatorPublication,
  type CreatorPublicationState,
} from "./use-creator-publication";
import {
  useCreatorProfile,
  type CreatorProfileState,
} from "./use-creator-profile";

/** The key of a screen, for the effects that follow a change of it (a step, the review, « Mon profil »). */
function screenKeyOf(screen: CreatorScreen): string {
  return screen.kind === "step" ? `step-${screen.step}` : screen.kind;
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CreatorProfileScreen() {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <CreatorProfileView />;
}

function CreatorProfileView() {
  const t = useTranslations("creatorProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { signedOut, creatorProfile } = useMember();
  const { adopt } = creatorProfile;
  // Read from the mount: a way out clicked while the profile loads must not be taken over by the address of a step.
  const leaving = useLeavingPage();
  const state = useCreatorProfile({ onSignedOut: () => signedOut(null) });
  const envelope = useRef<HTMLDivElement>(null);
  useSamePageLinks(envelope);
  // Each profile the API gives goes to the shell too: its column and the home write the same state.
  const held = state.profile;
  useEffect(() => {
    if (held !== null) {
      adopt(creatorSummaryOf(held));
    }
  }, [held, adopt]);

  const back = (className: string) => (
    <Link href={memberPageHref("accountHub", locale)} className={className}>
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {tAccount("hub.back")}
    </Link>
  );

  const { phase, profile, draft } = state;

  // The loading title and the title of the loaded profile are two elements: a focus held by the first one (given by a
  // navigation, 17 §2.2) is handed to the second. Read as the first one is detached, before it leaves the page.
  const titleHeld = useRef(false);
  const holdTitle = useCallback((heading: HTMLHeadingElement | null) => {
    return () => {
      titleHeld.current =
        heading !== null && heading === document.activeElement;
    };
  }, []);
  const loaded = profile !== null && draft !== null && profile.alias !== null;
  useEffect(() => {
    if (!loaded || !titleHeld.current) {
      return;
    }
    titleHeld.current = false;
    const title = envelope.current?.querySelector("h1");
    if (title instanceof HTMLElement) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }, [loaded]);

  if (phase === "gone") {
    notFound();
  }

  let body: ReactNode;
  if (phase === "loading" || profile === null || draft === null) {
    body = (
      <>
        <PageHeader
          title={t("page.title")}
          titleRef={holdTitle}
          titleSize="section"
        />
        {phase === "unavailable" ? (
          <div className="flex flex-col gap-4">
            <ErrorNotice>{t("page.unavailable")}</ErrorNotice>
            <Button variant="secondary" onClick={state.reload}>
              {t("page.retry")}
            </Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-text-secondary">
            {t("page.loading")}
          </p>
        )}
      </>
    );
  } else if (profile.alias === null) {
    body = <NoStorefront isSearchable={profile.isSearchable} />;
  } else {
    body = (
      <LoadedProfile
        state={state}
        profile={profile}
        draft={draft}
        locale={locale}
        back={back(ACCOUNT_BACK_LINK_CLASSES)}
        leavingRef={leaving}
      />
    );
  }

  return (
    <PageBackContext value={back(BACK_LINK_CLASSES)}>
      <div ref={envelope} className={PROFILE_PAGE_CLASSES}>
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        {body}
      </div>
    </PageBackContext>
  );
}

/**
 * Without a storefront nothing is asked (17 §5.2; ruf/modele-ux.md §2): the card, no step, the switch of the search
 * inert.
 */
function NoStorefront({ isSearchable }: { isSearchable: boolean }) {
  const t = useTranslations("creatorProfile");
  const inert: CreatorPublicationState = {
    submit: { kind: "idle" },
    visibility: { kind: "idle" },
    publish: () => undefined,
    setSearchable: () => undefined,
  };
  return (
    <>
      <PageHeader title={t("page.title")} titleSize="section" />
      <EmptyState kind="closed" title={t("page.noStorefront")} />
      <CreatorVisibility
        isSearchable={isSearchable}
        publication={inert}
        disabled
      />
    </>
  );
}

function LoadedProfile({
  state,
  profile,
  draft,
  locale,
  back,
  leavingRef,
}: {
  state: CreatorProfileState;
  profile: NonNullable<CreatorProfileState["profile"]>;
  draft: NonNullable<CreatorProfileState["draft"]>;
  locale: AppLocale;
  back: ReactNode;
  /** True once a link to another page has been clicked: the address is then left alone. */
  leavingRef: RefObject<boolean>;
}) {
  const t = useTranslations("creatorProfile");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const tVerification = useTranslations("verification");
  const router = useRouter();
  const announce = useAnnouncer();
  const options = useMemo(
    () => creatorOptionsOf(t, tBrand, locale, profile.references),
    [t, tBrand, locale, profile.references],
  );
  const { signedOut, showProfileSteps } = useMember();
  const networkOptions = useMemo(
    () => networkOptionsOf(tBrand, profile.references),
    [tBrand, profile.references],
  );
  const networks = useCreatorNetworks({
    onSignedOut: () => signedOut(null),
    report: state.reportSave,
    onProgress: state.applyProgress,
  });
  const audience = useCreatorAudience({
    networks,
    onSignedOut: () => signedOut(null),
    report: state.reportSave,
  });
  // The state of the verification of the lines: one read for the whole screen, never one per step (RUF-A §1).
  const verification = useCreatorVerification({
    onSignedOut: () => signedOut(null),
  });
  // RUH-12: the code and the screenshots step 3 prepares for the one button of « Publier », held here so that a page
  // left keeps its files; a draft or a refused profile alone sends them (a published one asks on « Mes vérifications »).
  const checks = useNetworkChecks({
    reload: verification.reload,
    onSignedOut: () => signedOut(null),
  });
  const sendsChecks =
    profile.status === "draft" || profile.status === "rejected";
  const editable = isEditable(profile);

  // The step is the address's (RU-32): `?step=` read as Next follows it, a gesture of step writing the history.
  const searchParams = useSearchParams();
  const askedValue = searchParams.get(STEP_QUERY_PARAMETER);
  const asked = stepOfQuery(askedValue, CREATOR_STEPS.length);
  // D97 (1): the moment is resolved at each gesture of navigation (a new address) on the state of that instant, and
  // held until the next one; an answer of `PATCH` never moves it.
  const [held, setHeld] = useState<HeldScreen | null>(null);
  const nextHeld = heldScreenOf(
    held,
    askedValue,
    asked,
    profile.status,
    profile.missingRequired,
  );
  if (nextHeld !== held) {
    setHeld(nextHeld);
  }
  const screen = nextHeld.screen;
  const screenKey = screenKeyOf(screen);
  // D100 (RG125), D107 (RG144): the page of a network, read after the lines are, only on steps 3 and 4 (moments 1 and
  // 3); anywhere else, or for a code the draft does not know, the address is rewritten without it, with no message.
  const askedNetwork = searchParams.get(NETWORK_QUERY_PARAMETER);
  const { route: networkRoute, written: networkWritten } = networkAddressOf(
    askedNetwork,
    screen.kind === "step" && hasNetworkPages(screen.step),
    networks.phase === "ready" ? networks.lines : null,
  );
  // D107 (RG152): the origin lives where the pages of the networks do; anywhere else it is rewritten away.
  const askedOrigin = searchParams.get(PROFILE_ORIGIN_PARAMETER);
  const from = profileOriginOf(
    askedOrigin,
    screen.kind === "step" && hasNetworkPages(screen.step),
  );
  const goTo = useCallback(
    (target: CreatorStep | "review" | "profile") => {
      window.history.pushState(
        null,
        "",
        target === "profile"
          ? memberPagePath("accountProfile", locale)
          : memberStepPath("accountProfile", locale, target),
      );
    },
    [locale],
  );

  // The screen resolved is written in the address, so that the step does not move under the creator as the missing
  // fields change (the first incomplete step), and a reload comes back to it; « Mon profil » has no step (replaceState).
  const resolved = queryOfScreen(screen);
  useEffect(() => {
    const written = resolved === null ? null : stepQueryOf(resolved, locale);
    // A way out being followed (« ‹ Compte » clicked while the profile loaded) keeps the address: writing it would
    // take the navigation over.
    if (
      (written !== askedValue ||
        networkWritten !== askedNetwork ||
        from !== askedOrigin) &&
      !leavingRef.current
    ) {
      window.history.replaceState(
        null,
        "",
        written === null
          ? memberPagePath("accountProfile", locale)
          : withProfileOrigin(
              networkWritten === null
                ? memberStepPath("accountProfile", locale, resolved ?? 1)
                : memberStepNetworkPath(
                    "accountProfile",
                    locale,
                    resolved ?? 1,
                    networkWritten,
                  ),
              from,
            ),
      );
    }
  }, [
    resolved,
    askedValue,
    networkWritten,
    askedNetwork,
    from,
    askedOrigin,
    locale,
    leavingRef,
  ]);

  // Block 6 and the card of the publication change what the profile says (its count, its state, what is missing):
  // the profile is read again after each gesture, the draft left alone.
  const portfolio = useCreatorPortfolio({
    onSignedOut: () => signedOut(null),
    onChanged: () => void state.refresh(),
  });
  const reloadVerification = verification.reload;
  const refreshAll = useCallback(
    (): Promise<void> =>
      Promise.all([state.refresh(), reloadVerification()]).then(
        () => undefined,
      ),
    [state, reloadVerification],
  );
  const publication = useCreatorPublication({
    onSignedOut: () => signedOut(null),
    // the profile and the requests sent with it changed (or a refusal says they are not as drawn): both are read again
    onChanged: refreshAll,
    onSearchable: state.applyVisibility,
    // RG90: the review names what is missing, each as a link to its step; it stays shown so that the list is read.
    onMissing: () => undefined,
  });

  // What the pause still holds is sent at each change of screen, the way back included, without waiting; settled once
  // every save sent has its answer.
  const { flush } = state;
  const flushNetworks = networks.flush;
  const flushAudience = audience.flush;
  const flushAll = useCallback(
    (): Promise<void> =>
      Promise.all([flush(), flushNetworks(), flushAudience()]).then(
        () => undefined,
      ),
    [flush, flushNetworks, flushAudience],
  );
  const [left, setLeft] = useState(false);
  // « Save and finish later » waits for its save before telling (E03.1-CA04).
  const [leavePending, setLeavePending] = useState(false);
  // A step opened from the review leads back to it (« Revenir à la vérification »): kept in memory, never in the URL.
  const [origin, setOrigin] = useState({ key: screenKey, fixing: false });
  if (origin.key !== screenKey) {
    setOrigin({
      key: screenKey,
      fixing:
        screen.kind === "step" &&
        !screen.edit &&
        (origin.key === "review" || origin.fixing),
    });
  }
  // The step « Continuer » left, whose gaps the next step announces from the missing fields as they are once drawn.
  const gapsFrom = useRef<CreatorStep | null>(null);
  const missingNow = useRef(profile.missingRequired);
  useEffect(() => {
    missingNow.current = profile.missingRequired;
  }, [profile.missingRequired]);
  // The control a link of what is missing leads to, focused once its step is drawn.
  const pendingFocus = useRef<string | null>(null);
  // The « Modifier » of the preview a step was opened by, given the focus back on the way back (D97 (1)).
  const editOrigin = useRef<CreatorStep | null>(null);
  const [focusEdit, setFocusEdit] = useState<CreatorStep | null>(null);
  const forgetEdit = useCallback(() => setFocusEdit(null), []);
  const keepEdit = useCallback((step: CreatorStep) => {
    editOrigin.current = step;
  }, []);
  // A gesture of step waiting for its saves: a second click is not a second step.
  const moving = useRef(false);
  const mainLineId = mainLineOf(networks.lines)?.id ?? null;
  // A manque of step 3 or 4 that lives on the page of the main account (RG133, RG150): that page opens once the step is
  // drawn and the lines are read.
  const pendingMainPage = useRef<RequiredCode | null>(null);
  // The control of that page, named once the main line is known (the link may be followed before the lines are read),
  // which takes the focus in place of the title of the page once it opens (RG146, RG150).
  const mainPageControl = useRef<string | null>(null);
  const focusMissing = (code: RequiredCode) => {
    pendingFocus.current = controlOfMissing(code, mainLineId);
    pendingMainPage.current =
      networkDestinationOfMissing(code) === "page" ? code : null;
  };
  const shownScreen = useRef(screenKey);
  useEffect(() => {
    if (shownScreen.current === screenKey) {
      return;
    }
    const from = shownScreen.current;
    shownScreen.current = screenKey;
    void flushAll();
    // The notice of « Save and finish later » belongs to the step it was given on.
    setLeft(false);
    setLeavePending(false);
    window.scrollTo({ top: 0 });
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    const focus = (selector: string) =>
      document.querySelector<HTMLElement>(selector)?.focus();
    if (screen.kind === "step") {
      const step = t("wizard.announceStep", {
        step: screen.step,
        total: CREATOR_STEPS.length,
        title: t(`wizard.steps.${screen.step}.title`),
      });
      const gaps =
        gapsFrom.current === null
          ? null
          : missingOfStep(gapsFrom.current, missingNow.current).length;
      announce(
        gaps === null || gaps === 0
          ? step
          : `${t("wizard.announceGaps", { count: gaps })} ${step}`,
      );
      // From the preview the wizard is new and takes no focus by itself.
      if (from === "profile" || from === "review") {
        focus("[data-wizard] section h2");
      }
      if (wanted !== null) {
        // After the focus the frame gives its title; a control of the page of a network comes with that page (D100).
        focusWhenReady(wanted);
      }
    } else {
      if (screen.kind === "review") {
        announce(`${t("wizard.review.title")}.`);
      }
      // Back from a step opened by a « Modifier », the focus returns to it once the card is drawn; else the title.
      const origin = editOrigin.current;
      editOrigin.current = null;
      if (origin !== null && from.startsWith("step-")) {
        setFocusEdit(origin);
      } else {
        focus("[data-profile-page] h1");
      }
    }
    gapsFrom.current = null;
  }, [screenKey, screen, flushAll, announce, t]);

  // D100, D107: a link of what is missing that lives on the page of a network opens the page of the main account (else
  // of the first line) of its step in place of the list the step opened on, the entry of the history replaced (RG133,
  // RG150). Its control, named here with the main line, takes the focus when the page opens (below, `focusWhenReady`).
  const mainLine = mainLineOf(networks.lines);
  useEffect(() => {
    const missing = pendingMainPage.current;
    if (
      missing === null ||
      screen.kind !== "step" ||
      !hasNetworkPages(screen.step) ||
      networks.phase !== "ready"
    ) {
      return;
    }
    pendingMainPage.current = null;
    if (mainLine !== undefined) {
      mainPageControl.current = controlOfMissing(missing, mainLine.id);
      window.history.replaceState(
        null,
        "",
        withProfileOrigin(
          memberStepNetworkPath(
            "accountProfile",
            locale,
            screen.step,
            networkParamOf(mainLine, networks.lines),
          ),
          from,
        ),
      );
    }
  }, [screen, networks.phase, networks.lines, mainLine, from, locale]);

  // RG131: a network added opens its page, a new entry of the history (the Précédent of the browser leads to the list).
  const { addedLineId } = networks;
  const toldAdded = useRef(addedLineId);
  useEffect(() => {
    if (addedLineId === null || addedLineId === toldAdded.current) {
      return;
    }
    toldAdded.current = addedLineId;
    const line = networks.lines.find((other) => other.id === addedLineId);
    if (line !== undefined) {
      window.history.pushState(
        null,
        "",
        withProfileOrigin(
          memberStepNetworkPath(
            "accountProfile",
            locale,
            3,
            networkParamOf(line, networks.lines),
          ),
          from,
        ),
      );
    }
  }, [addedLineId, networks.lines, from, locale]);

  // RG153: « Ajouter un réseau » of « Mes réseaux » arrives on the list of step 3: the field that adds takes the focus
  // once the lines are read. At the arrival alone, a list come back to giving it to the row left.
  const arrivedToAdd = useRef(
    from !== null &&
      askedNetwork === null &&
      screen.kind === "step" &&
      screen.step === 3,
  );
  useEffect(() => {
    if (!arrivedToAdd.current || networks.phase !== "ready") {
      return;
    }
    arrivedToAdd.current = false;
    const addField = controlOfMissing("networkLines", null);
    if (addField !== null) {
      focusWhenReady(addField);
    }
  }, [networks.phase]);

  // RG130, RG128, RG148: opening a page or leaving it saves at once what the pause still holds (the line and its
  // audience), without waiting for the answer; a page opened from the list (or from another page) is drawn from the top
  // with the focus on its title, a page met at the arrival (the lines being read) takes none. Opening a page is not
  // changing step: no announcement.
  const openedPage =
    networkRoute.kind === "page" ? networkRoute.lineId : networkRoute.kind;
  const shownPage = useRef<string | null>(null);
  useEffect(() => {
    const before = shownPage.current;
    shownPage.current = openedPage;
    void flushNetworks();
    void flushAudience();
    if (
      before !== null &&
      before !== "waiting" &&
      openedPage !== before &&
      openedPage !== "list" &&
      openedPage !== "waiting"
    ) {
      window.scrollTo({ top: 0 });
      const control = mainPageControl.current;
      mainPageControl.current = null;
      if (control === null) {
        document
          .querySelector<HTMLElement>("[data-wizard] section h2")
          ?.focus({ preventScroll: true });
      } else {
        focusWhenReady(control);
      }
    }
  }, [openedPage, flushNetworks, flushAudience]);

  // The profile has just been sent: told once (E03.7-CA04); the state is the API's. With its verifications (RUH-12), the
  // title of the confirmation takes the focus; alone, the title of the page.
  const sent =
    publication.submit.kind === "submitted" ? publication.submit.view : null;
  const sentWithRequests = sent?.withRequests ?? null;
  useEffect(() => {
    if (sentWithRequests === null) {
      return;
    }
    announce(
      sentWithRequests
        ? t("publish.sentAll.announce")
        : t("publish.sentAnnounce"),
    );
    // The block « Publier » leaves with the focus it held: a title takes it.
    (
      (sentWithRequests
        ? document.querySelector<HTMLElement>("[data-sent-title]")
        : null) ?? document.querySelector<HTMLElement>("[data-profile-page] h1")
    )?.focus();
  }, [sentWithRequests, announce, t]);

  // « Save and finish later » tells the draft is saved only once the save is confirmed; a failure drops the wait.
  useEffect(() => {
    if (!leavePending) {
      return;
    }
    const outcome = leaveOutcomeOf(state.save);
    if (outcome === "wait") {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the wait ends with the save it follows
    setLeavePending(false);
    if (outcome === "done") {
      setLeft(true);
      announce(t("wizard.leaveAnnounce"));
    }
  }, [leavePending, state.save, announce, t]);

  // The one success that is told: the first save accepted after a failure (C25).
  const failed = useRef(false);
  useEffect(() => {
    const next = recoveryOf(failed.current, state.save);
    failed.current = next.failed;
    if (next.recovered) {
      announce(t("save.recovered"));
    }
  }, [state.save, announce, t]);

  const fields: CreatorFieldsProps = {
    profile,
    draft,
    errors: state.fieldErrors,
    options,
    change: state.change,
  };
  const labelOf = (code: string) =>
    networkOptions.find((option) => option.code === code)?.label ?? code;
  // The address of the list (`?step=3`, `?step=4`) and of the page of a network (`?step=3&network=<code>`, D107: the same
  // codes at step 4), the links of its rows.
  const networkHrefOf = (step: 3 | 4) => (param: string | null) =>
    withProfileOrigin(
      param === null
        ? memberStepPath("accountProfile", locale, step)
        : memberStepNetworkPath("accountProfile", locale, step, param),
      from,
    );
  const layerId = useId();
  const layerIds = {
    step: `${layerId}-step`,
    internal: `${layerId}-internal`,
  };

  // D97 (2): the steps the column lists, from the resolution of this screen (moment 1: the steps and the review;
  // moment 3: the steps alone; « Mon profil »: none); withdrawn when the screen leaves.
  useEffect(() => {
    const column = columnStepsOf(screen, profile.missingRequired);
    showProfileSteps(
      column === null
        ? null
        : {
            page: "accountProfile",
            label: t("wizard.stepsLabel"),
            links: [
              ...column.steps.map(({ step, state: stepState }) => ({
                kind: "step" as const,
                // the entry of the step shown keeps its origin: it is not a change of step (RG152)
                href: withProfileOrigin(
                  memberStepPath("accountProfile", locale, step),
                  screen.kind === "step" && screen.step === step ? from : null,
                ),
                number: step,
                label: t(`wizard.steps.${step}.short`),
                state: stepState,
                word: t("wizard.stepState", { state: stepState }),
              })),
              ...(column.review === null
                ? []
                : [
                    {
                      kind: "review" as const,
                      href: memberStepPath("accountProfile", locale, "review"),
                      label: t("wizard.review.title"),
                      current: column.review.current,
                    },
                  ]),
            ],
          },
    );
  }, [screen, profile.missingRequired, from, locale, t, showProfileSteps]);
  useEffect(() => () => showProfileSteps(null), [showProfileSteps]);

  if (screen.kind !== "step") {
    // « Mon profil » (moment 2) and the review (moment 1): the preview; the way back of a page of the account, hidden
    // from lg as on the others.
    return (
      <PageBackContext value={back}>
        <CreatorMyProfile
          profile={profile}
          publication={publication}
          sent={sent}
          focusEdit={focusEdit}
          onEditFocused={forgetEdit}
          onEdit={keepEdit}
          onMissingLink={focusMissing}
          networks={{
            lines: networks.phase === "ready" ? networks.lines : [],
            verification,
            checks,
            labelOf,
            onFix: (selector) => {
              pendingFocus.current = selector;
            },
          }}
        />
      </PageBackContext>
    );
  }

  // The steps share one frame, which gives its title the focus at each change of its name.
  const current = screen.step;
  const editing = screen.edit;
  const states = stepStatesOf(current, profile.missingRequired);
  const toComplete = stepsToCompleteOf(states);
  const view = saveStatusViewOf(state.save);
  const save: SaveStatusProps = {
    state: view.state,
    savedAt: view.at === null ? undefined : formatSavedTime(view.at, locale),
    idleText: t("save.idle"),
    savingText: t("save.saving"),
    savedText: (time) => t("save.saved", { time }),
    failedText: t("save.retry"),
    retryLabel: t("page.retry"),
    onRetry: () => void flushAll(),
  };
  // RUF-fix-9: a button of the frame changes the screen once what the pause held has its answer, so that the segment
  // of the step left is drawn from what the API says after its last entry, never from the answer before it (the
  // segments and the links keep the change at once, the effect above flushing).
  const moveTo = (
    target: CreatorStep | "review" | "profile",
    from: CreatorStep | null = null,
  ) => {
    if (moving.current) {
      return;
    }
    moving.current = true;
    void flushAll().then(() => {
      moving.current = false;
      if (leavingRef.current) {
        return;
      }
      gapsFrom.current = from;
      goTo(target);
    });
  };
  const continueFrom = (step: CreatorStep) =>
    moveTo(step === 5 ? "review" : ((step + 1) as CreatorStep), step);
  const remainingOf = () =>
    current === 1
      ? t("wizard.totalTime", { minutes: minutesLeftOf(1) })
      : t("wizard.timeLeft", { minutes: minutesLeftOf(current) });
  const layer = current === 3 || current === 4 ? "revealed" : "public";

  let content: ReactNode;
  switch (current) {
    case 1:
      content = (
        <div data-section="presentation" className="contents">
          <PresentationFields {...fields} layerIds={layerIds} />
        </div>
      );
      break;
    case 2:
      content = (
        <div data-section="editorial" className="contents">
          <EditorialFields {...fields} stepLayerId={layerIds.step} />
        </div>
      );
      break;
    case 3:
      content = (
        <div data-section="networks" className="contents">
          <NetworksFields
            state={networks}
            networks={networkOptions}
            labelOf={labelOf}
            bandLabelOf={(group, code) => bandLabelOf(t, group, code)}
            verification={verification}
            stepLayerId={layerIds.step}
            route={networkRoute}
            hrefOf={networkHrefOf(3)}
            checks={sendsChecks ? checks : null}
            readOnly={!editable}
          />
        </div>
      );
      break;
    case 4:
      content = (
        <div data-section="audience" className="contents">
          <AudienceFields
            networks={networks}
            audience={audience}
            labelOf={labelOf}
            stepLayerId={layerIds.step}
            route={networkRoute}
            hrefOf={networkHrefOf(4)}
            readOnly={!editable}
          />
        </div>
      );
      break;
    case 5:
      content = (
        <div data-section="offer" className="contents">
          <OfferFields
            {...fields}
            stepLayerId={layerIds.step}
            readOnly={!editable}
            networkCodes={
              networks.phase === "ready"
                ? new Set(networks.lines.map((line) => line.networkCode))
                : null
            }
          >
            <div data-section="portfolio" className="contents">
              <PortfolioFields
                state={portfolio}
                editable={editable}
                stepLayerId={layerIds.step}
              />
            </div>
          </OfferFields>
        </div>
      );
      break;
  }

  // D100, D107: the title of the step is « {network} · {handle} » on the page of a network (the handle as typed, H3), with
  // the way back to the list above it (« ‹ Vos réseaux… », « ‹ Votre audience »); the key of the step stays the name of
  // the step, so that typing a handle neither remounts the step nor takes the focus.
  const stepName = t(`wizard.steps.${current}.title`);
  const pageStep = current === 3 || current === 4 ? current : null;
  const pageLine =
    pageStep !== null && networkRoute.kind === "page"
      ? networks.lines.find((line) => line.id === networkRoute.lineId)
      : undefined;
  const pageHandle =
    pageLine === undefined ? null : pageHandleOf(networks.drafts[pageLine.id]);
  const name =
    pageLine === undefined
      ? stepName
      : pageHandle === null
        ? t("networks.page.titleNoHandle", {
            network: labelOf(pageLine.networkCode),
          })
        : t("networks.page.title", {
            network: labelOf(pageLine.networkCode),
            handle: pageHandle,
          });

  // RG153: the way back to « Mes réseaux », at the section of the network of the page left, once what the pause held has
  // its answer (D97 (7)); given up when another link has been followed meanwhile.
  // the network the address names: the anchor is right even before the lines are read
  const networksHref = networksPageHref(locale, networkWritten);
  const leaveForNetworks = () => {
    if (moving.current) {
      return;
    }
    moving.current = true;
    void flushAll().then(() => {
      moving.current = false;
      if (leavingRef.current) {
        return;
      }
      leavingRef.current = true;
      router.push(networksHref);
    });
  };

  return (
    <>
      {/* A step changed alone leads back to « Mon profil » at every width, never beside a second way back; come from
          « Mes réseaux », any step leads back there in place of it. */}
      {from !== null ? (
        <Link
          href={networksHref}
          data-back-networks=""
          className={cn(BACK_LINK_CLASSES, "self-start")}
          onClick={(event) => {
            // a modified click opens a tab or a window: it stays the browser's
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            event.preventDefault();
            // the click was read as a way out (`useLeavingPage`): the page is not left until the saves are answered
            leavingRef.current = false;
            leaveForNetworks();
          }}
        >
          <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
          {tAccount("nav.accountVerifications")}
        </Link>
      ) : editing ? (
        <a
          href={memberPagePath("accountProfile", locale)}
          data-back-profile=""
          className={cn(BACK_LINK_CLASSES, "self-start")}
        >
          <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
          {t("preview.back")}
        </a>
      ) : (
        back
      )}
      <Wizard
        title={t("page.title")}
        progress={
          editing
            ? stepName
            : t("wizard.progress", {
                step: current,
                total: CREATOR_STEPS.length,
              })
        }
        stepsLabel={t("wizard.stepsLabel")}
        stepsInColumn
        steps={
          editing
            ? []
            : CREATOR_STEPS.map((step) => ({
                id: `step-${step}`,
                label: t("wizard.segment", {
                  step,
                  title: t(`wizard.steps.${step}.title`),
                  state: states[step],
                }),
                state: states[step],
                href: withProfileOrigin(
                  memberStepPath("accountProfile", locale, step),
                  step === current ? from : null,
                ),
              }))
        }
        status={
          profile.status === "rejected" ? (
            <ProfileStateBadge status={profile.status} />
          ) : profile.status === "draft" ? (
            <p className="text-sm text-text-secondary">
              {t("wizard.draftLead")}
            </p>
          ) : undefined
        }
        remaining={editing ? undefined : remainingOf()}
        toComplete={
          editing || toComplete === 0
            ? undefined
            : t("wizard.toComplete", { count: toComplete })
        }
        leave={
          editing
            ? undefined
            : {
                label: t("wizard.leave"),
                onClick: () => {
                  void flushAll();
                  setLeavePending(true);
                },
              }
        }
        save={save}
        name={name}
        nameKey={stepName}
        lead={
          pageLine === undefined || pageStep === null ? undefined : (
            <a
              href={networkHrefOf(pageStep)(null)}
              data-network-back=""
              className={cn(BACK_LINK_CLASSES, "self-start")}
            >
              <ChevronLeftIcon
                aria-hidden="true"
                className={BACK_ICON_CLASSES}
              />
              {stepName}
            </a>
          )
        }
        intro={
          pageLine === undefined
            ? t(`wizard.steps.${current}.intro`)
            : undefined
        }
        // On the page of a network the badge comes after its states, in the page (RG126, RG145): the step does not draw it
        // twice.
        badge={
          pageLine === undefined ? (
            <LayerBadge
              id={layerIds.step}
              layer={layer}
              label={t(`layer.${layer}`)}
              wrap
            />
          ) : undefined
        }
        back={
          current === 1 || editing
            ? undefined
            : {
                label: t("wizard.previous"),
                onClick: () => moveTo((current - 1) as CreatorStep),
              }
        }
        next={
          editing && from !== null
            ? {
                label: tVerification("hub.return"),
                onClick: leaveForNetworks,
              }
            : editing
              ? {
                  label: t("wizard.backToProfile"),
                  onClick: () => moveTo("profile"),
                }
              : origin.fixing
                ? {
                    label: t("wizard.backToReview"),
                    onClick: () => moveTo("review"),
                  }
                : {
                    label:
                      current === 5 ? t("wizard.toReview") : t("wizard.next"),
                    onClick: () => continueFrom(current),
                  }
        }
        notice={
          <>
            {/* « Save and finish later » tells the draft is saved; never over a save that failed (C25 says it). */}
            {left && state.save.kind !== "retrying" ? (
              <Notice tone="success" announce={false}>
                {t("wizard.leaveNotice")}
              </Notice>
            ) : null}
            <PublicationRefusal profile={profile} />
          </>
        }
      >
        {/* Steps 3 to 5 freeze their fields themselves. */}
        <fieldset
          disabled={!editable && current < 3}
          className={SECTION_FIELDSET_CLASSES}
        >
          {content}
        </fieldset>
      </Wizard>
    </>
  );
}
