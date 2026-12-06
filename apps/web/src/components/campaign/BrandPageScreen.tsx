"use client";

// "Page de la marque" (docs/mvp/17 §5.6; 22-refonte-ux-ui E05b.1; 06 RG4, RG53, RG73 to RG75; D11, D46, D48, D78;
// jalons/rui, line 05): the published brand of an open campaign as a creator reads it, under that campaign alone. The
// head (C68), the glance (C35, three cells at most), the facts apps/api compared (C36, never a score), the presentation
// cut at four lines, the campaigns of the brand read once (C06), what it looks for (C38), how it works (C07), then the
// box (C39) beside the reading from 1 024 px and its bar below. The words are the translation files', the lines
// brand-page-view.ts, the state use-brand-page.ts. A campaign unknown, not visible, paused, closed or of an unpublished
// brand, and the campaigns of its brand refused, are the one page « n'est plus ouverte » (E05b.1-CA14). No website, no
// contact, no first name, no identifier of the brand, no amount, rate, net or price (D46, D48, D78); no gesture of
// contact or application (Lot 4). The page of a creator: any other role finds no such page.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { BrandHero } from "@/components/member/ui/BrandHero";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { Card } from "@/components/member/ui/Card";
import { ChipList } from "@/components/member/ui/ChipList";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import { ReasonList } from "@/components/member/ui/ReasonList";
import { RowList } from "@/components/member/ui/RowList";
import { Section } from "@/components/member/ui/Section";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ChevronLeftIcon,
  ClockIcon,
  InfoIcon,
  ListChecksIcon,
  MapPinIcon,
  UserRoundIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import { routing, type AppLocale } from "@/i18n/routing";
import {
  brandPageViewOf,
  type BrandPageLabels,
  type BrandPageLookingGroup,
  type BrandPageView,
  type BrandPageWorkLine,
} from "./brand-page-view";
import { BRAND_PAGE_GLANCE_CLASSES } from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import type { FeedFailure } from "./open-campaigns-view";
import { useBrandPage } from "./use-brand-page";

type Translate = ReturnType<typeof useTranslations<"campaign">>;
type TranslateBrand = ReturnType<typeof useTranslations<"brandProfile">>;

/** The `h2` « Campagnes ouvertes », the target of the box and of the bar (E05b.1-S16). */
const CAMPAIGNS_TITLE_ID = "brand-page-campaigns";
const PRESENTATION_ID = "brand-page-presentation";

const SECONDARY_CLASSES = "text-sm text-text-secondary";
const PRESENTATION_CLASSES = "whitespace-pre-line text-md";
const PRESENTATION_CLAMP_CLASSES = "line-clamp-4";
// From 768 px the bar stays to 1 023 px: the reserve under the content follows it (RUI-B §5).
const READING_BAR_RESERVE_CLASSES = "max-lg:pb-(--size-mobile-space-reading)";

function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function BrandPageScreen({ id }: { id: string }) {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <BrandPageView id={id} />;
}

function BrandPageView({ id }: { id: string }) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = localeOf(useLocale());
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useBrandPage(id, { onSignedOut: () => signedOut(null) });
  const labels = useMemo<BrandPageLabels>(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return {
      ...previewLabelsOf(t, tBrand, locale),
      list: (items) => list.format(items),
    };
  }, [t, tBrand, locale]);
  const view = useMemo(
    () =>
      state.record === null || state.campaigns === null
        ? null
        : brandPageViewOf(state.record, state.campaigns, labels),
    [state.record, state.campaigns, labels],
  );

  const offline = online ? null : (
    <Notice tone="warning" announce={false}>
      {tAccount("offline")}
    </Notice>
  );
  const toCampaigns = (
    <Link
      href={memberPageHref(CAMPAIGNS_PAGE, locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("record.back")}
    </Link>
  );

  if (state.phase === "gone") {
    // The one 404 of the page (E05b.1-CA14): the words of the record, never a technical error.
    return (
      <PageFrame variant="wide" gap="reading" data-brand-page="gone">
        <PageHeader above={toCampaigns} title={t("record.gone.title")} />
        {offline}
        <Card>
          <p className="text-md text-text-secondary">{t("record.gone.text")}</p>
          <Link
            href={memberPageHref(CAMPAIGNS_PAGE, locale)}
            className={TEXT_LINK_CLASSES}
          >
            {t("record.back")}
          </Link>
        </Card>
      </PageFrame>
    );
  }

  if (view === null) {
    return (
      <PageFrame variant="wide" gap="reading" data-brand-page={state.phase}>
        <PageHeader above={toCampaigns} title={t("brandPage.title")} />
        {offline}
        {state.phase === "failed" ? (
          <div className="flex flex-col items-start gap-4">
            <ErrorNotice>
              {failureText(t, state.failure, state.retryAfterSeconds)}
            </ErrorNotice>
            {state.failure === "forbidden" ? null : (
              <Button variant="secondary" onClick={state.reload}>
                {t("record.retry")}
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <Skeleton shape="card" label={t("brandPage.loading")} />
            <Skeleton shape="row" count={3} label={t("brandPage.loading")} />
            <Skeleton shape="line" count={3} label={t("brandPage.loading")} />
          </div>
        )}
      </PageFrame>
    );
  }

  return (
    <BrandPageBody
      id={id}
      view={view}
      logo={
        state.logo === null
          ? undefined
          : `data:${state.logo.contentType};base64,${state.logo.data}`
      }
      offline={offline}
    />
  );
}

function failureText(
  t: Translate,
  failure: FeedFailure | null,
  retryAfterSeconds: number | null,
): string {
  if (failure === "forbidden") {
    return t("record.forbidden");
  }
  if (failure === "rate_limited") {
    return retryAfterSeconds === null
      ? t("record.rateLimited")
      : t("record.rateLimitedWait", { seconds: retryAfterSeconds });
  }
  return t("record.unavailable");
}

export function lookingLabel(
  t: Translate,
  tBrand: TranslateBrand,
  group: BrandPageLookingGroup,
): string {
  return group === "workingLanguages"
    ? tBrand("fields.workingLanguages.label")
    : t(`brandPage.looking.${group}`);
}

export function workLabel(
  t: Translate,
  tBrand: TranslateBrand,
  line: BrandPageWorkLine,
): string {
  switch (line) {
    case "collaborationRhythm":
      return tBrand("fields.collaborationRhythm.label");
    case "targetMarkets":
      return tBrand("fields.targetMarkets.label");
    case "secondarySectors":
      return tBrand("fields.secondarySectors.label");
    default:
      return t(`brandPage.work.${line}`);
  }
}

function BrandPageBody({
  id,
  view,
  logo,
  offline,
}: {
  id: string;
  view: BrandPageView;
  logo: string | undefined;
  offline: ReactNode;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const locale = localeOf(useLocale());
  const campaignsTitle = useRef<HTMLHeadingElement>(null);
  // The box and the bar go to the campaigns: the focus on their title, which scrolls at once (no animation, AN-1).
  const toList = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    campaignsTitle.current?.focus();
  };
  const count = view.more
    ? t("brandPage.countMore", { count: view.count })
    : String(view.count);
  const asideCount = view.more
    ? t("brandPage.aside.countMore", { count: view.count })
    : t("brandPage.aside.count", { count: view.count });

  const back = (
    <Link
      href={memberPageHref(CAMPAIGN_PAGE, locale, id)}
      className={BACK_LINK_CLASSES}
      data-brand-page-back=""
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("brandPage.back", { title: view.campaignTitle ?? t("list.untitled") })}
    </Link>
  );

  const glance = [
    ...(view.badge === null
      ? []
      : [
          {
            label: t("brandPage.glance.badgeTerm"),
            value: view.badge,
            verified: true,
          },
        ]),
    {
      label: t("brandPage.glance.campaigns", { count: view.count }),
      value: count,
    },
    ...(view.companySize === null
      ? []
      : [{ label: t("brandPage.glance.size"), value: view.companySize }]),
  ];

  const noContact = (
    <>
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
    </>
  );

  const main = (
    <>
      <HiddenTitleSection
        title={t("brandPage.glance.title")}
        divider={false}
        data="glance"
      >
        <div className={BRAND_PAGE_GLANCE_CLASSES}>
          <KeyFigures variant="figures" items={glance} />
        </div>
      </HiddenTitleSection>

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
        <Presentation text={view.presentation} />
      )}

      <CampaignsSection view={view} titleRef={campaignsTitle} />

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

      {/* Below 1 024 px the box is away: its last words come at the end of the page (E05b-Q10). */}
      <div
        className="flex flex-col gap-3 border-t-(length:--border-width-thin) border-border-default pt-5 lg:hidden"
        data-brand-page-end=""
      >
        {noContact}
      </div>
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
      {noContact}
    </div>
  );

  return (
    <PageFrame
      variant="wide"
      gap="reading"
      stickyBar="reading"
      className={READING_BAR_RESERVE_CLASSES}
      data-brand-page="ready"
    >
      <div>{back}</div>
      {offline}
      <BrandHero
        name={view.name}
        logo={logo}
        badge={
          view.badge === null ? undefined : <VerifiedBadge text={view.badge} />
        }
        meta={view.meta}
      />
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
    </PageFrame>
  );
}

/** A section whose `h2` is read off screen (E05b.1-S07, S12): the glance and the facts. */
export function HiddenTitleSection({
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
export function Presentation({ text }: { text: string }) {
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
      <h2 id={titleId} className={sectionTitleClasses("reading")}>
        {tBrand("fields.presentation.label")}
      </h2>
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
  view: BrandPageView;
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
