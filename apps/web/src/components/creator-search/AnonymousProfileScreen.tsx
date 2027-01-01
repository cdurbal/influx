"use client";

// The anonymous profile a brand opens from its search (E02b.1; docs/mvp/10 RG1, RG15, RG41, RG42, RG48, RG50, RG51,
// RG55, RG61, RG65, RG66; 17 §4.4, §7.1; 08 RG4, RG7, RG10; D38, D45, D46, D48, D78; jalons/l3f commit 11, jalons/ruh
// lines 04 and 05): the way back to the search, its gallery (C34: a carousel above the title below 768 px, a mosaic under
// it from 768 px, the whole-screen dialog), the title, which takes the focus on arrival, « Profil {alias} », the one
// name, the sentence of anonymity and, from 768 px, « Ajouter à ma sélection » (S05). Then the reading (C40): who the
// creator is (S10, S11, the region when the base serves it, RG15), the key figures of the main line (C35) and the date
// of its figures; « Proposé car » (C36) and the note of vigilance; the presentation cut at four lines; each listed line
// with its dated badges, its figures and their source, and the sentence of 08 RG10 once a badge is shown; the bands of
// the audience of the main line, named (C37); the editorial line and the offer (C38, C07), the body shared with the
// creator's preview (ProfileBody.tsx, line 09). Beside it from 1 024 px the
// box « Mise en relation » and the box of the private selection (C39, ProfileSelection.tsx); below, their blocks at the
// end of the column and the bar S42. The actions (RG55): « Ajouter à ma sélection », three buttons of one state,
// « Demander une sélection à l'équipe INFLUXX » (permanent, RG61) and « Demander une mise en relation » with its
// variants and its panel (jalons/l4b line 05, components/introductions), read from the API.
// Beside the name, the icon « Profil vérifié » named with its dated badge; in the line of who, the pastille of the alias
// and the month of the first publication as served (D102, S2), never a date of sign-up; no amount (D48, D78). Opening the profile is journaled and
// bounded by the base (RG66, T15.2): one read per alias, never again for a gallery, a width, a list chosen or a
// re-render; an alias unknown, excluded or malformed is told once, « ce profil n'est plus disponible » (CA49). The page
// of a brand: any other role finds no such page (18 T14.3, T14.4). The profile is the answer of the API as it is
// (shortlists-view.ts), never a reconstitution.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useOnline } from "@/components/auth/use-online";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { IntroductionAction } from "@/components/introductions/IntroductionAction";
import { IntroductionRequestPanel } from "@/components/introductions/IntroductionRequestPanel";
import { useIntroductionRequest } from "@/components/introductions/use-introduction-request";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { Card } from "@/components/member/ui/Card";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { MediaGallery } from "@/components/member/ui/MediaGallery";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PAGE_HEADER_ABOVE_CLASSES } from "@/components/member/ui/page-header-classes";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon, EyeOffIcon } from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import { openCreatorProfile } from "./creator-search-api";
import {
  PROFILE_ANONYMOUS_CLASSES,
  PROFILE_BAR_NOTE_CLASSES,
  PROFILE_BAR_TITLE_CLASSES,
  PROFILE_END_CLASSES,
  PROFILE_GALLERY_CLASSES,
  PROFILE_HEAD_CLASSES,
  PROFILE_LINE_ICON_CLASSES,
  PROFILE_RULE_CLASSES,
  PROFILE_SAVE_CLASSES,
  PROFILE_SAVE_HELD_CLASSES,
  PROFILE_SCREEN_CLASSES,
  SEARCH_PAGE_CLASSES,
} from "./creator-search-classes";
import {
  cardVisualsOf,
  profileScoresViewOf,
  waitOf,
  type SearchQuery,
} from "./creator-search-view";
import { ProfileBody, ProfileName } from "./ProfileBody";
import {
  ProfileSelectionBox,
  ProfileSelectionEnd,
  refusalIdOf,
  SelectionHeart,
  SelectionRefusal,
  type ProfileSelectionProps,
} from "./ProfileSelection";
import {
  PROFILE_VISUALS_SHOWN,
  profileGalleryOf,
  profileHref,
  profileScreenOf,
  profileViewOf,
  requestHref,
  searchHref,
  type OpenedProfile,
  type ProfileScreen,
  type SearchPlace,
} from "./shortlists-view";
import { useVisualImages } from "./use-card-visuals";
import { useSearchLabels } from "./use-search-labels";
import { useSelectionToggle } from "./use-selection-toggle";
import { useShortlists } from "./use-shortlists";

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function AnonymousProfileScreen({
  alias,
  query,
  page,
  listId,
}: {
  alias: string;
  query: SearchQuery;
  page: number;
  listId: string | null;
}) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <AnonymousProfileView alias={alias} place={{ query, page, listId }} />;
}

/**
 * Opens the profile once: it is journaled and counted by the base, so a second run of the effect (React's strict
 * mode) or a re-render never asks again; going to another alias asks again.
 */
function useOpenedProfile(alias: string, onSignedOut: () => void) {
  const [answer, setAnswer] = useState<{
    alias: string;
    screen: ProfileScreen;
  } | null>(null);
  const asked = useRef<string | null>(null);
  const callbacks = useRef(onSignedOut);
  useEffect(() => {
    callbacks.current = onSignedOut;
  }, [onSignedOut]);
  useEffect(() => {
    if (asked.current === alias) {
      return;
    }
    asked.current = alias;
    void openCreatorProfile(alias).then((result) => {
      if (result.kind === "unauthenticated") {
        callbacks.current();
        return;
      }
      setAnswer({ alias, screen: profileScreenOf(result) });
    });
  }, [alias]);
  return answer?.alias === alias
    ? answer.screen
    : ({ kind: "loading" } as const);
}

function AnonymousProfileView({
  alias,
  place,
}: {
  alias: string;
  place: SearchPlace;
}) {
  const t = useTranslations("creatorSearch");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const onSignedOut = () => signedOut(null);
  const screen = useOpenedProfile(alias, onSignedOut);
  const back = (
    <Link href={searchHref(locale, place)} className={BACK_LINK_CLASSES}>
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("profile.back")}
    </Link>
  );
  const offline = online ? null : (
    <Notice tone="warning">{tAccount("offline")}</Notice>
  );
  if (screen.kind === "profile") {
    return (
      <OpenedProfileView
        alias={alias}
        profile={screen.profile}
        place={place}
        back={back}
        offline={offline}
        onSignedOut={onSignedOut}
      />
    );
  }
  return (
    <PageBackContext value={back}>
      <div className={SEARCH_PAGE_CLASSES}>
        {offline}
        <PageHeader title={t("profile.title")} />
        <ProfileState screen={screen} place={place} />
      </div>
    </PageBackContext>
  );
}

/** Every state of the page but the profile itself: loading, closed (D38), brand not published, gone, bucket, failed. */
function ProfileState({
  screen,
  place,
}: {
  screen: Exclude<ProfileScreen, { kind: "profile" }>;
  place: SearchPlace;
}) {
  const t = useTranslations("creatorSearch");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const request = (
    <Link
      href={requestHref(locale, place)}
      className={buttonClasses("secondary")}
    >
      {t("request.link")}
    </Link>
  );
  switch (screen.kind) {
    case "loading":
      // C09 at the shapes of the page to come (B §1): the gallery, the lines of who; nothing before one second
      return (
        <div className="flex flex-col gap-5">
          <Skeleton shape="photo" label={t("profile.loading")} />
          <Skeleton shape="line" count={3} label={t("profile.loading")} />
        </div>
      );
    case "closed":
      return (
        <Card>
          <h2 className={CARD_TITLE}>{t("closed.title")}</h2>
          <p data-state="closed" className="text-md text-text-secondary">
            {t("closed.notice")}
          </p>
          {request}
        </Card>
      );
    case "brand_not_published":
      return (
        <Card>
          <p
            data-state="brand_not_published"
            className="text-md text-text-secondary"
          >
            {tBrand("search.blockedUntilPublished")}
          </p>
          <Link
            href={memberPageHref("accountProfile", locale)}
            className={TEXT_LINK_CLASSES}
          >
            {t("notPublished.action")}
          </Link>
        </Card>
      );
    case "gone":
      return (
        <Card>
          <p data-state="gone" className="text-md text-text-secondary">
            {t("profile.gone")}
          </p>
          <Link
            href={searchHref(locale, place)}
            className={buttonClasses("secondary")}
          >
            {t("profile.back")}
          </Link>
        </Card>
      );
    case "rate_limited": {
      const wait = waitOf(screen.retryAfterSeconds);
      return (
        <div className="flex flex-col gap-4">
          <Notice tone="warning">
            <p data-state="rate_limited">{t("profile.rateLimited")}</p>
            {wait === null ? null : (
              <p>
                {wait.unit === "minutes"
                  ? t("profile.waitMinutes", { count: wait.count })
                  : t("profile.waitHours", { count: wait.count })}
              </p>
            )}
          </Notice>
          {request}
        </div>
      );
    }
    case "failed":
      return (
        <div className="flex flex-col gap-4">
          <ErrorNotice>
            <span data-state="failed">{t("profile.failed")}</span>
          </ErrorNotice>
          <Link
            href={searchHref(locale, place)}
            className={buttonClasses("secondary")}
          >
            {t("profile.back")}
          </Link>
        </div>
      );
  }
}

function OpenedProfileView({
  alias,
  profile,
  place,
  back,
  offline,
  onSignedOut,
}: {
  alias: string;
  profile: OpenedProfile;
  place: SearchPlace;
  back: ReactNode;
  offline: ReactNode;
  onSignedOut: () => void;
}) {
  const t = useTranslations("creatorSearch");
  const locale = useLocale();
  const router = useRouter();
  const labels = useSearchLabels();
  const selection = useShortlists({
    preferredId: place.listId,
    onSignedOut,
  });
  const toggle = useSelectionToggle(selection, alias);
  const { me } = useMember();
  const introduction = useIntroductionRequest({
    alias,
    termsLocale: me.preferredLanguage,
    onSignedOut,
  });
  const titleRef = useRef<HTMLHeadingElement>(null);
  const saveRefusalId = useId();
  const barRefusalId = useId();
  // after the navigation that opened it, the focus is on the title (B §5, E02b §5)
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  const view = useMemo(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return profileViewOf(profile, labels, (items) => list.format(items));
  }, [profile, labels, locale]);
  // « Scores INFLUXX » as served (SAH-07, D114, D122): the networks in the order of « Réseaux », nothing recomputed
  const scores = useMemo(
    () =>
      profileScoresViewOf(
        profile.scores,
        view.networks.map((network) => network.code),
        (code) => labels.card.network(code),
      ),
    [profile.scores, view.networks, labels],
  );
  // every approved visual served, each read once per mount: never again for the dialog or a width (A §3)
  const refs = useMemo(
    () => cardVisualsOf(profile, PROFILE_VISUALS_SHOWN),
    [profile],
  );
  const visuals = useVisualImages(refs, onSignedOut);
  const gallery = useMemo(
    () => profileGalleryOf(view.card, visuals.images, visuals.failed, labels),
    [view.card, visuals.images, visuals.failed, labels],
  );
  const box: ProfileSelectionProps = {
    alias,
    selection,
    toggle,
    availability: view.availability,
    requestHref: `/${locale}${requestHref(locale, place)}`,
    // another list: the address takes it, the page is not opened again (A §1, RG66)
    onChoose: (listId) =>
      router.replace(profileHref(alias, locale, { ...place, listId }), {
        scroll: false,
      }),
  };
  return (
    <div className={PROFILE_SCREEN_CLASSES}>
      {offline}
      <div className={PROFILE_HEAD_CLASSES}>
        <div className={PAGE_HEADER_ABOVE_CLASSES}>{back}</div>
        {/* without a visual, neither a mosaic nor a carousel: the title, then the body (E02b §5) */}
        {gallery.length === 0 ? null : (
          <MediaGallery
            className={PROFILE_GALLERY_CLASSES}
            items={gallery}
            allLabel={t("profile.showAllVisuals", { count: gallery.length })}
            title={t("profile.gallery.title", { alias })}
            closeLabel={t("profile.gallery.close")}
            // never drawn: the gallery is not mounted without a visual
            emptyLabel=""
          />
        )}
        <PageBackContext value={null}>
          <PageHeader
            title={view.title ?? t("profile.title")}
            titleRef={titleRef}
            actions={
              <div className={PROFILE_SAVE_CLASSES}>
                <ActionLink
                  variant="save"
                  className={
                    toggle.held ? PROFILE_SAVE_HELD_CLASSES : undefined
                  }
                  aria-disabled={toggle.busy || toggle.waiting}
                  aria-describedby={refusalIdOf(toggle, "title", saveRefusalId)}
                  data-add-to-selection-mirror={alias}
                  data-held={toggle.held ? "yes" : "no"}
                  onClick={() => void toggle.press("title")}
                >
                  {toggle.held ? t("shortlist.remove") : t("shortlist.add")}
                </ActionLink>
                <SelectionRefusal
                  id={saveRefusalId}
                  toggle={toggle}
                  from="title"
                />
              </div>
            }
            meta={
              <div className="flex flex-col gap-2">
                <ProfileName view={view} />
                <p data-anonymous="" className={PROFILE_ANONYMOUS_CLASSES}>
                  <EyeOffIcon
                    aria-hidden="true"
                    className={PROFILE_LINE_ICON_CLASSES}
                  />
                  <span>{t("profile.anonymous")}</span>
                </p>
              </div>
            }
          />
        </PageBackContext>
      </div>
      <ReadingLayout
        data-profile={alias}
        asideLabel={t("profile.selection.title")}
        main={
          <>
            <ProfileBody
              view={view}
              vigilance={profile.vigilance}
              networksNote={t("profile.networksNote")}
              scores={scores}
            />
            <IntroductionAction
              request={introduction}
              className={PROFILE_END_CLASSES}
            />
            <ProfileSelectionEnd {...box} />
          </>
        }
        aside={
          <>
            <IntroductionAction request={introduction} />
            <div aria-hidden="true" className={PROFILE_RULE_CLASSES} />
            <ProfileSelectionBox {...box} />
          </>
        }
      />
      <IntroductionRequestPanel request={introduction} />
      <MobileActionBar
        data-profile-bar=""
        text={
          toggle.refusal?.from === "bar" ? (
            <SelectionRefusal id={barRefusalId} toggle={toggle} from="bar" />
          ) : (
            <>
              {view.availability === null ? null : (
                <span className={PROFILE_BAR_TITLE_CLASSES}>
                  {view.availability}
                </span>
              )}
              <span className={PROFILE_BAR_NOTE_CLASSES}>
                {t("profile.bar.private")}
              </span>
            </>
          )
        }
        action={
          <Button
            size="bar"
            aria-disabled={toggle.busy || toggle.waiting}
            aria-describedby={refusalIdOf(toggle, "bar", barRefusalId)}
            icon={<SelectionHeart held={toggle.held} />}
            data-add-to-selection-mirror={alias}
            data-held={toggle.held ? "yes" : "no"}
            onClick={() => void toggle.press("bar")}
          >
            {toggle.held ? t("profile.bar.added") : t("profile.bar.add")}
          </Button>
        }
      />
    </div>
  );
}
