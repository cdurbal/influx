"use client";

// « Ce que voit une marque » on « Mon profil » (E15.1; docs/mvp/07 RG84, RG102, RG104; 17 §5.2, §7.1; D97 (4); jalons/ruh
// line 09, F0 Q6, A §5, B §5, M §7, S §5): the creator reads his own page as the platform serves it to a brand, before
// and after an introduction, on the body of the anonymous profile (ProfileBody.tsx, the same components, E15.1-CA07),
// in the frame of a preview (C66). Two grey tabs (C22, one tab stop, arrows, Home and End) and the sentence of each; a
// profile not yet published says so; a tab « après » that reveals nothing says why instead of the same page twice. The
// buttons of the brand are a decor, inert and announced (E15-Q1, RU-43): `span`s without a datum in a `div inert`, out
// of the tab order and of the reading, in the disabled tone of the charter (`text-disabled`, the grey of the mockup,
// AA lifted for this decor by the founder on 2026-12-11; never an opacity, RU-09),
// the sentence that says so outside it, once: in the box from 1 024 px, under the hat of the frame below. The handle and
// the address are text, never a link (E15-Q4). It draws the answer of `GET /v1/me/creator-profile/preview` and nothing
// else (creator-preview-body.ts); no amount, rate, net or price (D48, D78, RG103). Since jalons/ruh R7a (recette 7,
// founder 2026-12-13), after the gallery, the creator's own visuals that wait for their review, each marked « En
// modération » with its sentence in a tooltip: his alone, apart from what a brand is served (RG104 as R7a amends it).
import type { PortfolioImageResponse } from "@influx/contracts/creator-portfolio";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import { useLocale, useTranslations } from "next-intl";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  PROFILE_ANONYMOUS_CLASSES,
  PROFILE_AVAILABILITY_CLASSES,
  PROFILE_AVAILABILITY_ICON_CLASSES,
  PROFILE_GALLERY_CLASSES,
  PROFILE_HEAD_CLASSES,
  PROFILE_LINE_ICON_CLASSES,
} from "@/components/creator-search/creator-search-classes";
import {
  ProfileBody,
  ProfileName,
} from "@/components/creator-search/ProfileBody";
import { profileGalleryOf } from "@/components/creator-search/shortlists-view";
import { useSearchLabels } from "@/components/creator-search/use-search-labels";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { MediaGallery } from "@/components/member/ui/MediaGallery";
import { Notice } from "@/components/member/ui/Notice";
import { PAGE_TITLE_CLASSES } from "@/components/member/ui/page-header-classes";
import { PreviewFrame } from "@/components/member/ui/PreviewFrame";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import {
  segmentClasses,
  segmentedTrackClasses,
} from "@/components/member/ui/segmented-control-classes";
import { useMinBreakpoint } from "@/components/member/use-min-breakpoint";
import { cn } from "@/components/ui/class-names";
import {
  CalendarCheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  HeartIcon,
} from "@/components/ui/icons";
import {
  PREVIEW_BODY_CLASSES,
  PREVIEW_DECOR_BOX_CLASSES,
  PREVIEW_DECOR_HEART_CLASSES,
  PREVIEW_DECOR_ICON_CLASSES,
  PREVIEW_DECOR_NOTE_CLASSES,
  PREVIEW_DECOR_PILL_CLASSES,
  PREVIEW_DECOR_TITLE_CLASSES,
  PREVIEW_EXAMPLE_CLASSES,
  PREVIEW_HEAD_CLASSES,
  PREVIEW_INTRO_CLASSES,
  PREVIEW_PENDING_CLASSES,
  PREVIEW_PENDING_IMAGE_CLASSES,
  PREVIEW_PENDING_ITEM_CLASSES,
  PREVIEW_TABS_CLASSES,
  PREVIEW_TITLE_ROW_CLASSES,
} from "./creator-profile-classes";
import type { PendingPlacedVisual } from "./creator-portfolio-view";
import { previewBodyOf } from "./creator-preview-body";
import type { PreviewTab } from "./creator-preview-view";
import type { PreviewSection } from "./creator-profile-steps";

const TABS: readonly PreviewTab[] = ["before", "after"];

/** The two tabs, one panel at a time; arrows, Home and End move between them and choose (WAI-ARIA tabs, E15 §5). */
function PreviewTabList({
  tab,
  base,
  onSelect,
}: {
  tab: PreviewTab;
  base: string;
  onSelect: (tab: PreviewTab) => void;
}) {
  const t = useTranslations("creatorProfile");
  const refs = useRef<Partial<Record<PreviewTab, HTMLButtonElement | null>>>(
    {},
  );
  const select = (next: PreviewTab) => {
    onSelect(next);
    refs.current[next]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      select(TABS[(index + 1) % TABS.length] ?? tab);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      select(TABS[(index + TABS.length - 1) % TABS.length] ?? tab);
    } else if (event.key === "Home") {
      select(TABS[0] ?? tab);
    } else if (event.key === "End") {
      select(TABS[TABS.length - 1] ?? tab);
    } else {
      return;
    }
    event.preventDefault();
  };
  return (
    // C22 as tabs: its track and its segments, grey, without a tick (E15.1-CA02); the panel is named by the tab
    <div
      role="tablist"
      aria-label={t("preview.tabs")}
      data-preview-tabs=""
      className={cn(segmentedTrackClasses("tabs"), PREVIEW_TABS_CLASSES)}
    >
      {TABS.map((name) => {
        const selected = name === tab;
        return (
          <button
            key={name}
            ref={(node) => {
              refs.current[name] = node;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${name}`}
            aria-selected={selected}
            aria-controls={`${base}-panel`}
            tabIndex={selected ? 0 : -1}
            data-preview-tab={name}
            onClick={() => onSelect(name)}
            onKeyDown={onKeyDown}
            className={segmentClasses("tabs", selected)}
          >
            {t(`preview.${name}`)}
          </button>
        );
      })}
    </div>
  );
}

/** The sentence of the decor (S21, frozen): read, outside the inert part, once on the page. */
function DecorNote() {
  const t = useTranslations("creatorProfile");
  return (
    <p data-preview-decor-note="" className={PREVIEW_DECOR_NOTE_CLASSES}>
      {t("preview.decor")}
    </p>
  );
}

/** The add button of the brand as a decor: a `span` without a datum, inert (E15.1-S10, S21). */
function DecorAdd() {
  const t = useTranslations("creatorSearch");
  return (
    <span className={PREVIEW_DECOR_PILL_CLASSES}>
      <HeartIcon aria-hidden="true" className={PREVIEW_DECOR_ICON_CLASSES} />
      {t("shortlist.add")}
    </span>
  );
}

/**
 * The box of the brand (S21) from 1 024 px: the availability served, the sentence of the decor, then the decor, inert,
 * with no name of a list and no count.
 */
function DecorBox({
  availability,
  wide,
}: {
  availability: string | null;
  wide: boolean;
}) {
  const t = useTranslations("creatorSearch");
  return (
    <>
      {availability === null ? null : (
        <p data-availability="" className={PROFILE_AVAILABILITY_CLASSES}>
          <CalendarCheckIcon
            aria-hidden="true"
            className={PROFILE_AVAILABILITY_ICON_CLASSES}
          />
          {availability}
        </p>
      )}
      {wide ? <DecorNote /> : null}
      <div inert data-preview-decor="box" className={PREVIEW_DECOR_BOX_CLASSES}>
        <span className={PREVIEW_DECOR_TITLE_CLASSES}>
          {t("profile.selection.title")}
        </span>
        <DecorAdd />
      </div>
    </>
  );
}

/**
 * His own visuals that wait for their review (R7a): each one its picture, drawn from what the API stored once read, and
 * the mark of the step's grid (`portfolio.state.pending`, two words, the clock of C45) whose tooltip says that no brand
 * sees it yet; a visual whose read failed leaves the list. Nothing here is served to a brand.
 */
function PendingVisuals({
  pending,
  images,
  failed,
}: {
  pending: readonly PendingPlacedVisual[];
  images: Readonly<Record<string, PortfolioImageResponse>>;
  failed: ReadonlySet<string>;
}) {
  const t = useTranslations("creatorProfile");
  const shown = pending.filter((visual) => !failed.has(visual.id));
  if (shown.length === 0) {
    return null;
  }
  return (
    <ul data-preview-pending="" className={PREVIEW_PENDING_CLASSES}>
      {shown.map((visual) => {
        const image = images[visual.id];
        return (
          <li key={visual.id} className={PREVIEW_PENDING_ITEM_CLASSES}>
            {image === undefined ? (
              <span
                aria-hidden="true"
                className={PREVIEW_PENDING_IMAGE_CLASSES}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- a data: source built from what the API stored
              <img
                src={`data:${image.contentType};base64,${image.data}`}
                alt={t("portfolio.item", { position: visual.position })}
                className={PREVIEW_PENDING_IMAGE_CLASSES}
              />
            )}
            <InfoTip tip={[t("portfolio.pending")]}>
              <StatusBadge tone="neutral" icon={ClockIcon}>
                {t("portfolio.state.pending")}
              </StatusBadge>
            </InfoTip>
          </li>
        );
      })}
    </ul>
  );
}

export function CreatorPreviewTabs({
  preview,
  pending = [],
  images,
  failed,
  edit,
}: {
  preview: CreatorPreviewResponse;
  /** His visuals waiting for their review (R7a): shown to him alone, after the gallery. */
  pending?: readonly PendingPlacedVisual[];
  images: Readonly<Record<string, PortfolioImageResponse>>;
  /** The visuals whose read failed: gone from the gallery. */
  failed: ReadonlySet<string>;
  /** The links « Modifier » of each section, absent while the profile is frozen (D97 (1)). */
  edit?: Readonly<Record<PreviewSection, ReactNode>>;
}) {
  const t = useTranslations("creatorProfile");
  const tSearch = useTranslations("creatorSearch");
  const locale = useLocale();
  const labels = useSearchLabels();
  const wide = useMinBreakpoint("lg");
  const [tab, setTab] = useState<PreviewTab>("before");
  const base = useId();
  const body = useMemo(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return previewBodyOf(preview, tab, labels, (items) => list.format(items));
  }, [preview, tab, labels, locale]);
  const { view } = body;
  const gallery = useMemo(
    () => profileGalleryOf(view.card, images, failed, labels),
    [view.card, images, failed, labels],
  );
  const ModeIcon = tab === "before" ? EyeOffIcon : EyeIcon;
  return (
    <div className="flex flex-col gap-4">
      <PreviewTabList tab={tab} base={base} onSelect={setTab} />
      <p data-preview-intro="" className={PREVIEW_INTRO_CLASSES}>
        {t(tab === "before" ? "preview.beforeIntro" : "preview.afterIntro")}
      </p>
      {preview.published ? null : (
        <Notice tone="info" announce={false}>
          {t("preview.notPublished")}
        </Notice>
      )}
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${tab}`}
        data-preview-panel={tab}
      >
        <PreviewFrame variant="zone" label={t("preview.frameTitle")}>
          {body.afterEmpty === null ? (
            <>
              {wide ? null : <DecorNote />}
              <div data-preview-card="" className={PREVIEW_BODY_CLASSES}>
                {gallery.length === 0 ? (
                  <Notice tone="info" announce={false}>
                    <span data-preview-no-visual="">
                      {t("preview.noVisual")}
                    </span>
                  </Notice>
                ) : null}
                <div className={PROFILE_HEAD_CLASSES}>
                  {gallery.length === 0 ? null : (
                    <MediaGallery
                      className={PROFILE_GALLERY_CLASSES}
                      items={gallery}
                      allLabel={tSearch("profile.showAllVisuals", {
                        count: gallery.length,
                      })}
                      title={t("preview.gallery.title")}
                      closeLabel={t("preview.gallery.close")}
                      // never drawn: the gallery is not mounted without a visual
                      emptyLabel=""
                    />
                  )}
                  <PendingVisuals
                    pending={pending}
                    images={images}
                    failed={failed}
                  />
                  <div className={PREVIEW_HEAD_CLASSES}>
                    <div className="flex min-w-0 flex-col gap-2">
                      <div className={PREVIEW_TITLE_ROW_CLASSES}>
                        <h2 className={PAGE_TITLE_CLASSES}>
                          {view.title ?? tSearch("profile.title")}
                        </h2>
                        {edit?.presentation}
                      </div>
                      <ProfileName view={view} />
                      <p
                        data-preview-mode={tab}
                        className={PROFILE_ANONYMOUS_CLASSES}
                      >
                        <ModeIcon
                          aria-hidden="true"
                          className={PROFILE_LINE_ICON_CLASSES}
                        />
                        <span>{body.mode}</span>
                      </p>
                    </div>
                    <div
                      inert
                      data-preview-decor="heart"
                      className={PREVIEW_DECOR_HEART_CLASSES}
                    >
                      <DecorAdd />
                    </div>
                  </div>
                </div>
                <ReadingLayout
                  asideLabel={tSearch("profile.selection.title")}
                  main={
                    <ProfileBody
                      view={view}
                      vigilance={null}
                      networksNote={t("preview.networksNote")}
                      reasonsIntro={
                        body.example === null ? undefined : (
                          <p
                            data-preview-example=""
                            className={PREVIEW_EXAMPLE_CLASSES}
                          >
                            {body.example}
                          </p>
                        )
                      }
                      edit={edit}
                      scores={body.scores}
                      scoresPreview={body.scoresText}
                    />
                  }
                  aside={
                    <DecorBox availability={view.availability} wide={wide} />
                  }
                />
              </div>
            </>
          ) : (
            // The same page twice would read as a tab that does not work: the screen says why instead.
            <Notice tone="info" announce={false}>
              <span data-preview-after-empty={body.afterEmpty}>
                {t(`preview.afterEmpty.${body.afterEmpty}`)}
              </span>
            </Notice>
          )}
        </PreviewFrame>
      </div>
    </div>
  );
}
