"use client";

// The common body of the page of a brand (docs/mvp/22-refonte-ux-ui E05b.1; jalons/ruh R4d, the mockup
// proto-marque.html, state `createur`, is the truth): what a creator reads under an open campaign and what the brand
// reads of its own page in its preview, from one component, so that the preview never says something the page does
// not. The head (C68) on the ambient halo, its badge short with its dated sentence in a tip, its tagline under it
// (D106); the glance (C35, « sur INFLUXX depuis » its last cell), the
// facts apps/api compared when there are some (C36, never a score), the presentation cut at four lines, the open
// campaigns (C06), what the brand looks for (C38, four groups), how it works (C07, four lines), then the box (C39)
// beside the reading from 1 024 px and its bar below. No campaign: neither the section, the cell, the box nor the bar.
// The words are the translation files', the lines brand-page-view.ts. No website, no contact, no first name, no
// identifier of the brand, no amount, rate, net or price (D46, D48, D78); no gesture of contact or application (Lot 4).
// The brand's own preview alone adds, in the line of the badge, what of its page waits for the review (R7b), and a mark
// beside each text drawn with the value it proposed (R7c): the name, the sector, the tagline, the presentation.
import { useLocale, useTranslations } from "next-intl";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { BrandHero } from "@/components/member/ui/BrandHero";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { ChipList } from "@/components/member/ui/ChipList";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import {
  READING_LAYOUT_CLASSES,
  READING_MAIN_CLASSES,
} from "@/components/member/ui/reading-layout-classes";
import { ReasonList } from "@/components/member/ui/ReasonList";
import { RowList } from "@/components/member/ui/RowList";
import { Section } from "@/components/member/ui/Section";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { cn } from "@/components/ui/class-names";
import {
  ClockIcon,
  InfoIcon,
  ListChecksIcon,
  MapPinIcon,
  UserRoundIcon,
} from "@/components/ui/icons";
import { routing, type AppLocale } from "@/i18n/routing";
import { CAMPAIGN_PAGE, memberPagePath } from "@/lib/member-paths";
import {
  brandGlanceOf,
  type BrandPageContentView,
  type BrandPageLookingGroup,
  type BrandPageWorkLine,
} from "./brand-page-view";
import {
  BRAND_PAGE_HERO_CLASSES,
  brandPageGlanceClasses,
} from "./campaign-classes";

type Translate = ReturnType<typeof useTranslations<"campaign">>;
type TranslateBrand = ReturnType<typeof useTranslations<"brandProfile">>;

/** The `h2` « Campagnes ouvertes », the target of the box and of the bar (E05b.1-S16). */
const CAMPAIGNS_TITLE_ID = "brand-page-campaigns";
const PRESENTATION_ID = "brand-page-presentation";

const SECONDARY_CLASSES = "text-sm text-text-secondary";
const PRESENTATION_CLASSES = "whitespace-pre-line text-md";
const PRESENTATION_CLAMP_CLASSES = "line-clamp-4";
/** A text and its mark of the brand's own preview (R7c) on one line, the mark wrapping under it. */
const MARKED_ROW_CLASSES = "flex flex-wrap items-center gap-x-3 gap-y-2";
const MARKED_INLINE_CLASSES =
  "inline-flex flex-wrap items-center gap-x-3 gap-y-2";

/** The marks of the brand's own preview beside the texts drawn with the value proposed (jalons/ruh R7c). */
export type BrandPageMarks = Partial<
  Record<"name" | "sector" | "tagline" | "presentation", ReactNode>
>;

function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

function lookingLabel(
  t: Translate,
  tBrand: TranslateBrand,
  group: BrandPageLookingGroup,
): string {
  return group === "workingLanguages"
    ? tBrand("fields.workingLanguages.label")
    : t(`brandPage.looking.${group}`);
}

function workLabel(
  t: Translate,
  tBrand: TranslateBrand,
  line: BrandPageWorkLine,
): string {
  return line === "collaborationRhythm"
    ? tBrand("fields.collaborationRhythm.label")
    : t(`brandPage.work.${line}`);
}

/** The page of a brand without its frame: the screen gives the way back, the frame and its reserve for the bar. */
export function BrandPageContent({
  view,
  logo,
  pending,
  marks = {},
}: {
  view: BrandPageContentView;
  logo: string | undefined;
  /**
   * What of its page waits for the review, marked « En modération », in the line of the badge (jalons/ruh R7b): the
   * brand's own preview alone passes it; the page a creator reads never does.
   */
  pending?: ReactNode;
  /** Beside each text drawn with the value proposed, its mark (R7c): the brand's own preview alone passes them. */
  marks?: BrandPageMarks;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tVerification = useTranslations("verification");
  const locale = localeOf(useLocale());
  const campaignsTitle = useRef<HTMLHeadingElement>(null);
  // The box and the bar go to the campaigns: the focus on their title, which scrolls at once (no animation, AN-1).
  const toList = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    campaignsTitle.current?.focus();
  };
  const hasCampaigns = view.count > 0;
  const count = view.more
    ? t("brandPage.countMore", { count: view.count })
    : String(view.count);
  const asideCount = view.more
    ? t("brandPage.aside.countMore", { count: view.count })
    : t("brandPage.aside.count", { count: view.count });

  const glance = brandGlanceOf(view).map((cell) => {
    switch (cell.cell) {
      case "verified":
        return {
          label: t("brandPage.glance.verified"),
          value: cell.value,
          verified: true,
        };
      case "campaigns":
        return {
          label: t("brandPage.glance.campaigns", { count: cell.value }),
          value: count,
        };
      case "people":
        return { label: t("brandPage.glance.people"), value: cell.value };
      case "since":
        return { label: t("brandPage.glance.since"), value: cell.value };
    }
  });

  const main = (
    <>
      {glance.length === 0 ? null : (
        <HiddenTitleSection
          title={t("brandPage.glance.title")}
          divider={false}
          data="glance"
        >
          <div className={brandPageGlanceClasses(glance.length)}>
            <KeyFigures variant="figures" items={glance} />
          </div>
        </HiddenTitleSection>
      )}

      {view.facts.length === 0 ? null : (
        <HiddenTitleSection title={t("brandPage.facts.title")} data="facts">
          <ReasonList
            items={view.facts.map((fact) =>
              fact.kind === "topic"
                ? {
                    icon: ListChecksIcon,
                    title: t("brandPage.facts.topic.title", {
                      count: fact.count,
                      topics: fact.topics,
                    }),
                    body: t("brandPage.facts.topic.detail"),
                  }
                : {
                    icon: MapPinIcon,
                    title: t("brandPage.facts.country.title", {
                      country: fact.country,
                    }),
                    body: t("brandPage.facts.country.detail"),
                  },
            )}
          />
          <p className="flex items-center gap-2 text-xs text-text-secondary">
            <InfoIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
            {t("brandPage.facts.notAScore")}
          </p>
        </HiddenTitleSection>
      )}

      {view.presentation === null ? null : (
        <Presentation text={view.presentation} mark={marks.presentation} />
      )}

      {hasCampaigns ? (
        <CampaignsSection view={view} titleRef={campaignsTitle} />
      ) : null}

      {view.looking.length === 0 ? null : (
        <Section
          variant="reading"
          title={t("brandPage.looking.title")}
          data-brand-page-looking=""
        >
          <div className="grid gap-5 form:grid-cols-2">
            {view.looking.map(({ group, items }) => (
              <div key={group} className="flex flex-col gap-2">
                <h3 className={CARD_TITLE}>{lookingLabel(t, tBrand, group)}</h3>
                <ChipList
                  items={items}
                  label={lookingLabel(t, tBrand, group)}
                  data-looking={group}
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section
        variant="reading"
        title={t("brandPage.work.title")}
        data-brand-page-work=""
      >
        {view.work.length === 0 ? null : (
          <PropertyList
            size="md"
            labelWidth="reading"
            className="max-sm:grid-cols-1"
            items={view.work.map(({ line, value }) => ({
              label: workLabel(t, tBrand, line),
              value: <span data-work={line}>{value}</span>,
            }))}
          />
        )}
        <p className={SECONDARY_CLASSES}>{t("brandPage.work.terms")}</p>
      </Section>
    </>
  );

  const aside = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="font-display text-title-section font-extrabold">
          {asideCount}
        </p>
        {view.nearestDeadline === null ? null : (
          <p className={SECONDARY_CLASSES}>
            {t("brandPage.aside.nearest", {
              count: view.count,
              date: view.nearestDeadline,
            })}
          </p>
        )}
      </div>
      <a
        href={`#${CAMPAIGNS_TITLE_ID}`}
        onClick={toList}
        className={cn(buttonClasses("primary"), "w-full")}
      >
        {t("brandPage.aside.see")}
      </a>
      <div
        aria-hidden="true"
        className="border-t-(length:--border-width-thin) border-border-default"
      />
      <p className={SECONDARY_CLASSES} data-brand-page-no-contact="">
        {t("brandPage.noContact")}
      </p>
      <ActionLink
        href={memberPagePath("accountProfile", locale)}
        className="gap-2"
      >
        <UserRoundIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
        {t("brandPage.completeProfile")}
      </ActionLink>
    </div>
  );

  return (
    <>
      <BrandHero
        name={view.name}
        logo={logo}
        className={BRAND_PAGE_HERO_CLASSES}
        badge={
          view.badge === null && pending === undefined ? undefined : (
            <>
              {view.badge === null ? null : (
                <InfoTip
                  tip={[
                    view.badge,
                    tVerification("verif.badge.brandVerified.help"),
                  ]}
                  data-brand-badge=""
                >
                  <VerifiedBadge text={t("brandPage.badgeShort")} />
                </InfoTip>
              )}
              {pending}
            </>
          )
        }
        meta={
          marks.sector === undefined ? (
            view.meta
          ) : (
            <span className={MARKED_INLINE_CLASSES}>
              {view.meta}
              {marks.sector}
            </span>
          )
        }
        tagline={view.tagline ?? undefined}
        nameAside={marks.name}
        taglineAside={marks.tagline}
      />
      {hasCampaigns ? (
        <>
          <ReadingLayout
            main={main}
            aside={aside}
            asideLabel={t("brandPage.aside.label")}
          />
          <MobileActionBar
            label={t("brandPage.aside.label")}
            text={
              <>
                <span className="font-display font-bold">{asideCount}</span>
                {view.nearestDeadline === null ? null : (
                  <span className="text-xs text-text-secondary">
                    {t("brandPage.aside.barNearest", {
                      count: view.count,
                      date: view.nearestDeadline,
                    })}
                  </span>
                )}
              </>
            }
            action={
              <a
                href={`#${CAMPAIGNS_TITLE_ID}`}
                onClick={toList}
                aria-label={t("brandPage.aside.see")}
                className={buttonClasses("primary", "bar")}
              >
                {t("brandPage.aside.seeShort")}
              </a>
            }
          />
        </>
      ) : (
        // No open campaign (the brand's preview only): the reading keeps its column, without a box.
        <div className={READING_LAYOUT_CLASSES}>
          <div className={READING_MAIN_CLASSES}>{main}</div>
        </div>
      )}
    </>
  );
}

/** A section whose `h2` is read off screen (E05b.1-S07, S12): the glance and the facts. */
function HiddenTitleSection({
  title,
  divider = true,
  data,
  children,
}: {
  title: string;
  divider?: boolean;
  data: "glance" | "facts";
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={sectionClasses("reading", divider)}
      data-brand-page-section={data}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The presentation, cut at four lines; the button only when the text overflows them (E05b.1-CA07). */
function Presentation({ text, mark }: { text: string; mark?: ReactNode }) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = paragraph.current;
    if (element === null || open) return;
    const measure = () =>
      setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text]);
  return (
    <section
      aria-labelledby={titleId}
      className={sectionClasses("reading", true)}
      data-brand-page-presentation=""
    >
      {mark === undefined ? (
        <h2 id={titleId} className={sectionTitleClasses("reading")}>
          {tBrand("fields.presentation.label")}
        </h2>
      ) : (
        <div className={MARKED_ROW_CLASSES}>
          <h2 id={titleId} className={sectionTitleClasses("reading")}>
            {tBrand("fields.presentation.label")}
          </h2>
          {mark}
        </div>
      )}
      <p
        ref={paragraph}
        id={PRESENTATION_ID}
        className={cn(
          PRESENTATION_CLASSES,
          !open && PRESENTATION_CLAMP_CLASSES,
        )}
      >
        {text}
      </p>
      {overflows || open ? (
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={PRESENTATION_ID}
          className="self-start"
          onClick={() => setOpen((value) => !value)}
        >
          {open
            ? t("brandPage.presentation.less")
            : t("brandPage.presentation.more")}
        </Button>
      ) : null}
    </section>
  );
}

/** « Campagnes ouvertes » (E05b.1-S16, S17): the order served, the deadline with its clock, the mention of the 10. */
function CampaignsSection({
  view,
  titleRef,
}: {
  view: BrandPageContentView;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("campaign");
  const locale = localeOf(useLocale());
  return (
    <section
      aria-labelledby={CAMPAIGNS_TITLE_ID}
      className={sectionClasses("reading", true)}
      data-brand-page-campaigns=""
    >
      <h2
        id={CAMPAIGNS_TITLE_ID}
        ref={titleRef}
        tabIndex={-1}
        className={sectionTitleClasses("reading")}
      >
        {t("brandPage.campaigns.title")}
      </h2>
      <RowList
        variant="campaign"
        label={t("brandPage.campaigns.title")}
        items={view.campaigns.map((campaign) => ({
          id: campaign.id,
          href: memberPagePath(CAMPAIGN_PAGE, locale, campaign.id),
          title: campaign.title ?? t("list.untitled"),
          meta:
            campaign.deadline === null ? undefined : (
              <span className="inline-flex items-center gap-1 font-semibold">
                <ClockIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
                {t("feed.card.deadline", { date: campaign.deadline })}
              </span>
            ),
        }))}
      />
      {view.more ? (
        <p className={SECONDARY_CLASSES}>
          {t("brandPage.campaigns.more", { count: view.count })}
        </p>
      ) : null}
    </section>
  );
}
