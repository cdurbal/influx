"use client";

// The anonymous profile a brand opens from its search (E02b.1; docs/mvp/10 RG1, RG15, RG41, RG42, RG48, RG50, RG51,
// RG55, RG61, RG65, RG66; 17 §4.4, §7.1; 08 RG4, RG7, RG10; D38, D45, D46, D48, D78; jalons/l3f commit 11, jalons/ruh
// line 04): the way back to the search, its gallery (C34: a carousel above the title below 768 px, a mosaic under it
// from 768 px, the whole-screen dialog), the title, « Profil {alias} », the one name, and the sentence of anonymity;
// then who the creator is (S10, S11, the region when the base serves it, RG15), the key figures of the main line (C35)
// and the date of its figures; « Proposé car » and the note of vigilance; the two actions the pilot has (RG55): « Ajouter
// à ma sélection » and « Demander une sélection à l'équipe INFLUXX » (permanent, RG61); each listed line with its dated
// badges, its figures and their source, and the sentence of 08 RG10 once a badge is shown; the bands of the audience of
// the main line, named (C37); the offer. No other button: nothing leads to an introduction, which is Lot 4. No pastille
// of the alias, no date of sign-up (E02b-Q5). Opening the profile is journaled and bounded by the base (RG66, T15.2):
// one read per alias, never again for a gallery, a width or a re-render; an alias unknown, excluded or malformed is told
// once, « ce profil n'est plus disponible » (CA49). The page of a brand: any other role finds no such page (18 T14.3,
// T14.4). The profile is the answer of the API as it is (shortlists-view.ts), never a reconstitution.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useOnline } from "@/components/auth/use-online";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useMember } from "@/components/member/member-context";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { Card } from "@/components/member/ui/Card";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { MediaGallery } from "@/components/member/ui/MediaGallery";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PAGE_HEADER_ABOVE_CLASSES } from "@/components/member/ui/page-header-classes";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { RangeBar } from "@/components/member/ui/RangeBar";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  EyeOffIcon,
  StarIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import { AddToSelectionButton } from "./AddToSelectionButton";
import { openCreatorProfile } from "./creator-search-api";
import {
  CARD_ACTION_ROW_CLASSES,
  CARD_ACTIONS_CLASSES,
  PROFILE_ANONYMOUS_CLASSES,
  PROFILE_AUDIENCE_GROUP_CLASSES,
  PROFILE_AUDIENCE_GROUPS_CLASSES,
  PROFILE_AUDIENCE_TITLE_CLASSES,
  PROFILE_BADGES_CLASSES,
  PROFILE_BODY_CLASSES,
  PROFILE_GALLERY_CLASSES,
  PROFILE_HEAD_CLASSES,
  PROFILE_LINE_ICON_CLASSES,
  PROFILE_NAME_CLASSES,
  PROFILE_NETWORK_CLASSES,
  PROFILE_NETWORK_HEAD_CLASSES,
  PROFILE_NETWORK_NAME_CLASSES,
  PROFILE_NETWORKS_CLASSES,
  PROFILE_NOTE_CLASSES,
  PROFILE_PRIMARY_CLASSES,
  profileKeyFiguresClasses,
  SEARCH_PAGE_CLASSES,
  SEARCH_REASON_LIST_CLASSES,
} from "./creator-search-classes";
import { cardVisualsOf, waitOf, type SearchQuery } from "./creator-search-view";
import {
  PROFILE_VISUALS_SHOWN,
  profileGalleryOf,
  profileScreenOf,
  profileViewOf,
  requestHref,
  searchHref,
  type AnonymousProfileView,
  type OpenedProfile,
  type ProfileScreen,
  type SearchPlace,
} from "./shortlists-view";
import { useVisualImages } from "./use-card-visuals";
import { useSearchLabels } from "./use-search-labels";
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
  const labels = useSearchLabels();
  const selection = useShortlists({
    preferredId: place.listId,
    onSignedOut,
  });
  const view = useMemo(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return profileViewOf(profile, labels, (items) => list.format(items));
  }, [profile, labels, locale]);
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
  return (
    <div className={SEARCH_PAGE_CLASSES}>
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
            meta={
              <div className="flex flex-col gap-2">
                <p className={PROFILE_NAME_CLASSES}>{view.name}</p>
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
      <div data-profile={alias} className={PROFILE_BODY_CLASSES}>
        <SummarySection view={view} />
        <ReasonsSection view={view} vigilance={profile.vigilance} />
        <div className={cn(CARD_ACTIONS_CLASSES, "pb-6")}>
          <AddToSelectionButton selection={selection} alias={alias} />
          <div className={CARD_ACTION_ROW_CLASSES}>
            <Link
              href={requestHref(locale, place)}
              data-profile-request=""
              className={buttonClasses("secondary")}
            >
              {t("request.link")}
            </Link>
            <Link
              href={memberPageHref("advertiserShortlists", locale)}
              className={TEXT_LINK_CLASSES}
            >
              {t("panel.all")}
            </Link>
          </div>
          <p className="text-sm text-text-secondary">{t("profile.private")}</p>
        </div>
        <NetworksSection view={view} />
        <AudienceSection view={view} />
        <OfferSection view={view} />
      </div>
    </div>
  );
}

/** S10 to S17: who the creator is, the bio, the key figures of the main line and the date of its figures. */
function SummarySection({ view }: { view: AnonymousProfileView }) {
  const { headline } = view;
  return (
    <Section
      variant="reading"
      divider={false}
      data-summary=""
      title={
        headline === null ? (
          view.name
        ) : (
          <>
            {headline.before}
            {headline.region === null ? null : (
              <span data-field="residenceRegion">{headline.region}</span>
            )}
            {headline.after}
          </>
        )
      }
      description={view.summary ?? undefined}
    >
      {view.card.bio === null ? null : (
        <p data-field="bio" className="whitespace-pre-line text-md">
          {view.card.bio}
        </p>
      )}
      {view.keyFigures === null ? null : (
        <div
          role="group"
          aria-label={view.keyFigures.label}
          data-key-figures-of="main"
          className={profileKeyFiguresClasses(view.keyFigures.items.length)}
        >
          <KeyFigures variant="figures" items={view.keyFigures.items} />
        </div>
      )}
      {view.figuresUpdated === null ? null : (
        <p data-figures-updated="" className={PROFILE_NOTE_CLASSES}>
          {view.figuresUpdated}
        </p>
      )}
    </Section>
  );
}

/** « Proposé car » in the order of the API (RG41) and the note of vigilance after the last reason (RG42). */
function ReasonsSection({
  view,
  vigilance,
}: {
  view: AnonymousProfileView;
  vigilance: OpenedProfile["vigilance"];
}) {
  const t = useTranslations("creatorSearch");
  return (
    <Section variant="reading" title={t("reasons.title")} data-reasons="">
      <ul className={SEARCH_REASON_LIST_CLASSES}>
        {view.reasons.map((text, index) => (
          <li key={index}>{text}</li>
        ))}
      </ul>
      {view.vigilance === null ? null : (
        <p
          data-vigilance={vigilance}
          className="flex items-start gap-2 text-sm"
        >
          <CircleAlertIcon
            aria-hidden="true"
            className="size-(--size-icon-md) shrink-0 text-feedback-warning-icon"
          />
          <span>{t("reasons.vigilance", { text: view.vigilance })}</span>
        </p>
      )}
    </Section>
  );
}

/**
 * S22 to S24: each listed line, its name, « Compte principal », its badges dated in words (08 RG4; the help of RG7
 * beside the account's), its figures as bands (D61, RG113) and their source and date (RG49); under the lines, once a
 * badge is shown, the sentences of 08 RG10, never folded.
 */
function NetworksSection({ view }: { view: AnonymousProfileView }) {
  const tProfile = useTranslations("creatorProfile");
  if (view.networks.length === 0) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={tProfile("preview.sections.networks")}
      data-networks=""
    >
      <ul className={PROFILE_NETWORKS_CLASSES}>
        {view.networks.map((network) => (
          <li
            key={network.code}
            data-network={network.code}
            className={PROFILE_NETWORK_CLASSES}
          >
            <div className={PROFILE_NETWORK_HEAD_CLASSES}>
              <h3 className={PROFILE_NETWORK_NAME_CLASSES}>{network.name}</h3>
              {network.primary ? (
                <span data-primary="" className={PROFILE_PRIMARY_CLASSES}>
                  <StarIcon
                    aria-hidden="true"
                    className="size-(--size-icon-sm) shrink-0"
                  />
                  {tProfile("networks.primary.label")}
                </span>
              ) : null}
            </div>
            {network.badges.length === 0 ? null : (
              <div className={PROFILE_BADGES_CLASSES}>
                {network.badges.map((badge) => (
                  <Fragment key={badge.level}>
                    <VerifiedBadge text={badge.text} data-badge={badge.level} />
                    {badge.help === null ? null : (
                      <p className={PROFILE_NOTE_CLASSES}>{badge.help}</p>
                    )}
                  </Fragment>
                ))}
              </div>
            )}
            {network.figures.length === 0 ? null : (
              <KeyFigures variant="network" items={network.figures} />
            )}
            <p className={PROFILE_NOTE_CLASSES}>{network.source}</p>
          </li>
        ))}
      </ul>
      {view.badgeNotice.length === 0 ? null : (
        <div data-badge-notice="" className="flex flex-col gap-1">
          {view.badgeNotice.map((sentence) => (
            <p key={sentence} className={PROFILE_NOTE_CLASSES}>
              {sentence}
            </p>
          ))}
        </div>
      )}
    </Section>
  );
}

/** S25 to S29: the audience of the main line, its network named, bars of the bands served (C37), the gender. */
function AudienceSection({ view }: { view: AnonymousProfileView }) {
  const t = useTranslations("creatorSearch");
  const tProfile = useTranslations("creatorProfile");
  const { audience } = view;
  if (audience === null) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={tProfile("preview.sections.audience")}
      description={
        audience.network === null
          ? undefined
          : [t("profile.audience.network"), audience.network].join(" · ")
      }
      data-audience=""
    >
      <div className={PROFILE_AUDIENCE_GROUPS_CLASSES}>
        {audience.countries.length === 0 &&
        audience.mainCountry === null ? null : (
          <div className={PROFILE_AUDIENCE_GROUP_CLASSES}>
            <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
              {t("profile.audience.countries")}
            </h3>
            {audience.countries.length === 0 ? null : (
              <RangeBar items={audience.countries} data-range="countries" />
            )}
            {audience.mainCountry === null ? null : (
              <p className="text-sm">{audience.mainCountry}</p>
            )}
          </div>
        )}
        {audience.ages.length === 0 ? null : (
          <div className={PROFILE_AUDIENCE_GROUP_CLASSES}>
            <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
              {t("profile.audience.ages")}
            </h3>
            <RangeBar items={audience.ages} data-range="ages" />
          </div>
        )}
        {audience.gender === null ? null : (
          <p className="text-sm text-text-secondary">{audience.gender}</p>
        )}
      </div>
    </Section>
  );
}

/** The topics, tones and formats, the conditions and the availability, as rows until line 05 gives them their forms. */
function OfferSection({ view }: { view: AnonymousProfileView }) {
  const tProfile = useTranslations("creatorProfile");
  const { editorial, conditions, availability } = view.card.sections;
  const rows = [...editorial, ...conditions, ...availability];
  if (rows.length === 0) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={tProfile("preview.sections.offer")}
      data-offer=""
    >
      <PropertyList
        items={rows.map((row) => ({ label: row.label, value: row.value }))}
      />
    </Section>
  );
}
