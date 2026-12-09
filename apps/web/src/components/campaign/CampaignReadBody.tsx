"use client";

// The one drawing of a campaign as a creator reads it (E08.2; docs/mvp/09 RG32, RG40, RG80, RG81, RG102; 17 §5.6 as
// RUG-00 amends it, D98; D46, D48, D78; jalons/rug, commit 08, modele-ux.md §6, modele-secu.md S-2, S-4): the head (the
// brand with its dated badge, its sector and country, the title), the notices of RG40 and RG32 under it, never folded,
// then the photos of the campaign in the gallery C34 (D99, none without a photo), then the reading C40: « L'essentiel » (C35), « Ce qui vous concerne » (C36, the facts apps/api served), the campaign,
// the brief (« Lire la suite »), what is expected, the rights and conditions, whom it aims at, the brand and its page
// (RUI-05), and « Pour candidater » closing the column at every width (E08-Q7, S-4); beside it the box C39 (the days left,
// « Voir mon profil »), and under 1 024 px its bar. Shared by the creator's record and the brand's preview (RG102), so
// that the brand reads exactly what the creator reads; `inert` (the preview) draws no command: the brief whole, no
// link, no button, no bar (CA15, S-6), the gallery of the photos apart: it only opens a picture, never a way to the brand. The words come from campaign-read-view.ts and the translation files; nothing is
// decided here. Nothing in it is a way to contact the brand (RG81), and no amount, band, rate or net is drawn
// (CLAUDE.md §2, D48, D78).
import { useTranslations } from "next-intl";
import { useId, type ComponentType } from "react";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { MediaGallery } from "@/components/member/ui/MediaGallery";
import { Notice } from "@/components/member/ui/Notice";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import { ReasonList } from "@/components/member/ui/ReasonList";
import { Section } from "@/components/member/ui/Section";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { sectionClasses } from "@/components/member/ui/section-classes";
import { cn } from "@/components/ui/class-names";
import {
  CalendarIcon,
  ClockIcon,
  HandIcon,
  ImagesIcon,
  InfoIcon,
  ListChecksIcon,
  MapPinIcon,
} from "@/components/ui/icons";
import {
  READ_BRAND_CLASSES,
  READ_BRAND_NAME_CLASSES,
  READ_FACTS_NOTE_CLASSES,
  READ_NOTE_ICON_CLASSES,
  RECORD_ALERT_CLASSES,
  RECORD_ASIDE_CLASSES,
  RECORD_ASIDE_FIGURE_CLASSES,
  RECORD_BAR_RESERVE_CLASSES,
  RECORD_BUTTON_BLOCK_CLASSES,
  RECORD_CAPTION_CLASSES,
  RECORD_HEAD_CLASSES,
  RECORD_PAGE_CLASSES,
  RECORD_TITLE_CLASSES,
} from "./campaign-classes";
import type { ReadEssential, ReadRow, ReadView } from "./campaign-read-view";
import { BriefText, Bullets } from "./ReadingParts";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: "true" }>;

const ESSENTIAL_ICONS: Readonly<Record<ReadEssential["id"], Icon>> = {
  applications: ClockIcon,
  publication: CalendarIcon,
  work: ImagesIcon,
  counterpart: HandIcon,
};

/** The name of the box and of its bar (E08.2-S11, S13; X11): distinct from « Pour candidater », the section. */
const ASIDE_LABEL_KEY = "record.applications";

export function CampaignReadBody({
  view,
  untitled,
  logo,
  titleLevel,
  brandPageHref,
  profileHref,
  inert,
  photos,
}: {
  view: ReadView;
  /** The words of a campaign without a title yet (the brand's preview of a draft). */
  untitled: string;
  /** The logo of the brand, a `data:` source; absent, its initials. */
  logo: string | undefined;
  /** `h1` on the creator's record; `h2` on the brand's preview, whose page title is another. */
  titleLevel: "h1" | "h2";
  /** The page of the brand under this campaign (RUI-05); null on the preview. */
  brandPageHref: string | null;
  /** The creator's own profile (E08.2-S11); null on the preview. */
  profileHref: string | null;
  /** The preview of the brand: nothing in it is a command (CA15, S-6). */
  inert: boolean;
  /**
   * The pictures of the photos of the campaign, in their places, as `data:` sources (D99), read by the screen through
   * the route of its reader; none, a gallery that is not drawn. The gallery C34 is the same for the creator and the
   * preview (RG102).
   */
  photos: readonly string[];
}) {
  const t = useTranslations("campaign");
  const essentialsId = useId();
  const Title = titleLevel;
  const sectionLevel = titleLevel === "h1" ? "h2" : "h3";
  const SectionHeading = sectionLevel;
  const title = view.title ?? untitled;
  const days = view.days;
  const bar = !inert && profileHref !== null;

  const daysFigure =
    days.kind === "left" ? (
      <p
        className={cn(
          RECORD_ASIDE_FIGURE_CLASSES,
          days.urgent ? RECORD_ALERT_CLASSES : undefined,
        )}
        data-record-aside-figure=""
      >
        {t("record.daysLeft", { days: days.days })}
      </p>
    ) : null;
  const caption =
    days.kind === "left" && view.deadline !== null
      ? t("record.aside.caption", { date: view.deadline })
      : days.kind === "over"
        ? t("record.closedSince", { date: view.deadline ?? days.on })
        : null;
  const profileLink = (size: "md" | "bar") =>
    profileHref === null || inert ? null : (
      <a
        href={profileHref}
        className={cn(
          buttonClasses("secondary", size),
          size === "md" ? RECORD_BUTTON_BLOCK_CLASSES : undefined,
        )}
        data-read-profile-link={size === "md" ? "aside" : "bar"}
      >
        {t("record.profileButton")}
      </a>
    );

  const main = (
    <>
      {view.essentials.length === 0 ? null : (
        <section
          aria-labelledby={essentialsId}
          className={sectionClasses("reading", false)}
          data-preview-section="essentials"
        >
          <SectionHeading id={essentialsId} className="sr-only">
            {t("record.essentials")}
          </SectionHeading>
          <KeyFigures
            variant="essentials"
            items={view.essentials.map((cell) => ({
              label: cell.label,
              value: cell.value,
              sub: cell.sub,
              icon: ESSENTIAL_ICONS[cell.id],
            }))}
            data-read-essentials=""
          />
        </section>
      )}
      {view.facts.length === 0 ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("record.facts.title")}
          data-preview-section="facts"
        >
          <ReasonList
            items={view.facts.map((fact) => ({
              icon: fact.kind === "topic" ? ListChecksIcon : MapPinIcon,
              title: fact.title,
              body: fact.body,
            }))}
          />
          <p className={READ_FACTS_NOTE_CLASSES}>
            <InfoIcon aria-hidden="true" className={READ_NOTE_ICON_CLASSES} />
            {t("record.facts.notAScore")}
          </p>
        </Section>
      )}
      {view.about.length === 0 ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("record.campaign")}
          data-preview-section="about"
        >
          <Rows rows={view.about} />
        </Section>
      )}
      {view.brief === null ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("record.brief.title")}
          data-preview-section="brief"
          data-field="brief"
        >
          <BriefText text={view.brief} foldable={!inert} />
        </Section>
      )}
      {view.expected.keyMessages.length === 0 &&
      view.expected.restrictions.length === 0 &&
      view.expected.requestedItems.length === 0 ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("record.expected.title")}
          data-preview-section="expected"
        >
          <Bullets
            label={t("preview.rows.keyMessages")}
            items={view.expected.keyMessages}
          />
          <Bullets
            label={t("preview.rows.restrictions")}
            items={view.expected.restrictions}
          />
          <Bullets
            label={t("preview.rows.requestedItems")}
            items={view.expected.requestedItems}
          />
        </Section>
      )}
      {view.conditions.length === 0 ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("record.conditions.title")}
          data-preview-section="conditions"
        >
          <Rows rows={view.conditions} />
        </Section>
      )}
      {view.who.length === 0 ? null : (
        <Section
          variant="reading"
          as={sectionLevel}
          title={t("form.steps.3.title")}
          data-preview-section="who"
        >
          <Rows rows={view.who} />
        </Section>
      )}
      <Section
        variant="reading"
        as={sectionLevel}
        title={<span data-preview-brand="">{t("preview.brandTitle")}</span>}
        data-preview-section="brand"
      >
        {view.brandSection === null ? (
          <Notice tone="info" announce={false}>
            {t("preview.brandUnpublished")}
          </Notice>
        ) : (
          <>
            {view.brandSection.presentation === null ? null : (
              <p
                className="max-w-(--measure-text) wrap-anywhere whitespace-pre-line text-md"
                data-field="presentation"
              >
                {view.brandSection.presentation}
              </p>
            )}
            <Rows rows={view.brandSection.rows} />
            {brandPageHref === null || inert ? null : (
              <ActionLink
                variant="go"
                href={brandPageHref}
                className="self-start"
                data-brand-page-link=""
              >
                {t("record.brandPageLink")}
              </ActionLink>
            )}
          </>
        )}
      </Section>
      <Section
        variant="reading"
        as={sectionLevel}
        title={t("record.apply.title")}
        data-preview-section="apply"
      >
        <p className="text-md" data-campaign-notice="noApplication">
          {t("record.noApplication")}
        </p>
        <p className="text-md" data-campaign-notice="validation">
          {t("application.validationNotice")}
        </p>
        <p className="text-sm text-text-secondary" data-read-negotiate="">
          {t("budget.negotiate")}
        </p>
      </Section>
    </>
  );

  const aside = (
    <div className={RECORD_ASIDE_CLASSES} data-read-aside="">
      {daysFigure === null && caption === null ? null : (
        <div className="flex flex-col gap-1">
          {daysFigure}
          {caption === null ? null : (
            <p className={RECORD_CAPTION_CLASSES}>{caption}</p>
          )}
        </div>
      )}
      {profileLink("md")}
      {inert ? (
        // The replica of « Voir mon profil » (S-6): read as text, never a command (no button, link or tabindex), and
        // followed by the sentence that says why it does nothing here.
        <>
          <span
            aria-disabled="true"
            className={cn(
              buttonClasses("secondary", "md"),
              RECORD_BUTTON_BLOCK_CLASSES,
            )}
            data-read-profile-replica=""
          >
            {t("record.profileButton")}
          </span>
          <p className={RECORD_CAPTION_CLASSES} data-read-profile-note="">
            {t("preview.inertButton")}
          </p>
        </>
      ) : null}
    </div>
  );

  return (
    <div
      className={cn(
        RECORD_PAGE_CLASSES,
        bar ? RECORD_BAR_RESERVE_CLASSES : undefined,
      )}
      data-creator-preview=""
    >
      <header className={RECORD_HEAD_CLASSES}>
        {view.brand === null ? null : (
          <div className={READ_BRAND_CLASSES} data-read-brand="">
            {/* The plate stands for the name written beside it: hidden, so that the brand is read once. */}
            <span aria-hidden="true">
              <LogoPlate
                src={logo}
                name={view.brand.name}
                size={48}
                shape="plate"
              />
            </span>
            <div className="flex min-w-0 flex-col items-start gap-1">
              <p className={READ_BRAND_NAME_CLASSES}>{view.brand.name}</p>
              {view.brand.badge === null ? null : (
                <VerifiedBadge text={view.brand.badge} />
              )}
              <p className={RECORD_CAPTION_CLASSES}>{view.brand.meta}</p>
            </div>
          </div>
        )}
        <Title
          tabIndex={titleLevel === "h1" ? -1 : undefined}
          className={RECORD_TITLE_CLASSES}
        >
          {title}
        </Title>
        {view.notices.map((notice) => (
          <Notice
            key={notice}
            tone={notice === "usageRights" ? "warning" : "info"}
            announce={false}
          >
            <span data-campaign-notice={notice}>
              {notice === "usageRights"
                ? t("usageRights.warning")
                : t("disclosure.notice")}
            </span>
          </Notice>
        ))}
      </header>
      {photos.length === 0 ? null : (
        <MediaGallery
          data-preview-section="photos"
          items={photos.map((src, index) => ({
            src,
            alt: t("record.gallery.photo", {
              position: index + 1,
              total: photos.length,
            }),
          }))}
          title={t("record.gallery.label")}
          allLabel={t("record.gallery.all", { count: photos.length })}
          closeLabel={t("record.gallery.close")}
          // never drawn: the gallery is not mounted without a photo
          emptyLabel=""
        />
      )}
      <ReadingLayout
        main={main}
        aside={aside}
        asideLabel={t(ASIDE_LABEL_KEY)}
      />
      {bar ? (
        <MobileActionBar
          label={t(ASIDE_LABEL_KEY)}
          text={
            days.kind === "left" ? (
              <span>
                <span className="font-display font-bold">
                  {t("record.daysLeft", { days: days.days })}
                </span>{" "}
                <span className="text-xs text-text-secondary">
                  {t("record.bar.caption")}
                </span>
              </span>
            ) : (
              <span className="font-display font-bold">
                {t("record.apply.title")}
              </span>
            )
          }
          action={profileLink("bar")}
        />
      ) : null}
    </div>
  );
}

/** The rows of a section: a label, then its value as a line or a paragraph, each named by its key (`data-field`). */
function Rows({ rows }: { rows: readonly ReadRow[] }) {
  return (
    <PropertyList
      size="md"
      labelWidth="reading"
      className="max-sm:grid-cols-1"
      items={rows.map((line) => ({
        label: line.label,
        value: (
          <span
            data-field={line.key}
            className={
              line.paragraph === true ? "whitespace-pre-line" : undefined
            }
          >
            {line.value}
          </span>
        ),
      }))}
    />
  );
}
