"use client";

// E05b.2 (RUJ-05b; docs/mvp/22-refonte-ux-ui E05b; the mockup proto-marque.html, state `soumise`, is the truth): the
// page of a brand as a creator would read it once the entry is published, in the tab the decision screen opens. The
// band says that it is not published; then the head (C68), the glance (C35), the presentation, what the brand looks
// for (C38), how it works (C07) with the submitted website marked internal. No campaign, fact compared, box, way back
// nor contact (E05b-Q7), and no gesture but the reading. Nothing is called: the values come from the decision screen
// (use-brand-preview.ts), and without it the page says so. The lines are brand-submitted-view.ts.
// RUK-01 (E06-Q05; jalons/ruk/modele-archi.md §3, modele-ux.md §2): the same body for the public page of a published
// brand, opened from the record of its account, without its website (« sans domaine ») and without a way back: the
// record is a journaled read, the tab never leads to it.
import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { RECORD_FRAME_CLASSES } from "./bo-classes";
import {
  SUBMITTED_CLAMP_CLASSES,
  SUBMITTED_HERO_CLASSES,
  SUBMITTED_PRESENTATION_CLASSES,
  submittedGlanceClasses,
} from "./brand-submitted-classes";
import {
  submittedPageOf,
  type SubmittedPageView,
} from "./brand-submitted-view";
import { REVIEW_LIST } from "./queue-view-model";
import { usePageCrumb } from "./Shell";
import { BrandHero } from "./ui/BrandHero";
import { Button } from "./ui/Button";
import { ChipList } from "./ui/ChipList";
import { cn } from "./ui/class-names";
import { EmptyState } from "./ui/EmptyState";
import { CARD_TITLE } from "./ui/heading-classes";
import { BadgeCheckIcon, EyeOffIcon } from "./ui/icons";
import { KeyFigures } from "./ui/KeyFigures";
import { LayerBadge } from "./ui/LayerBadge";
import { PreviewFrame } from "./ui/PreviewFrame";
import { PropertyList } from "./ui/PropertyList";
import {
  READING_LAYOUT_CLASSES,
  READING_MAIN_CLASSES,
} from "./ui/reading-layout-classes";
import { Section } from "./ui/Section";
import { sectionClasses, sectionTitleClasses } from "./ui/section-classes";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useBrandPreview, usePublicPage } from "./use-brand-preview";

const t = messages.queueReview.preview;

export function BrandSubmittedPage({ entryId }: { entryId: string }) {
  usePageCrumb(t.crumb);
  const { state, retry } = useBrandPreview(entryId);
  if (state.kind === "ready") {
    return (
      <div className={RECORD_FRAME_CLASSES} data-submitted-page="ready">
        <PreviewFrame
          variant="strip"
          label={
            <>
              <b className="font-bold">{t.bannerTitle}</b> {t.banner}
            </>
          }
        >
          <SubmittedBody
            view={submittedPageOf(
              state.answer.preview,
              state.answer.websiteDomain,
            )}
            logo={state.logoUrl}
          />
        </PreviewFrame>
      </div>
    );
  }
  return (
    <div className={RECORD_FRAME_CLASSES} data-submitted-page={state.kind}>
      <h1 tabIndex={-1} className="sr-only">
        {t.crumb}
      </h1>
      {state.kind === "waiting" ? (
        <Skeleton shape="card" label={t.loading} />
      ) : (
        <EmptyState
          kind="closed"
          icon={EyeOffIcon}
          title={t.unavailableTitle}
          body={t.unavailable}
          live
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="secondary" onClick={retry}>
                {t.retry}
              </Button>
              <Link
                href={REVIEW_LIST}
                prefetch={false}
                className="inline-flex min-h-(--size-touch-target) items-center font-display text-sm font-action-secondary underline underline-offset-(--offset-link)"
              >
                {messages.claimedReview.done.back}
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}

const p = messages.accountRecord.preview;

/** The public page of a brand, answered by the record of its account (E06-Q05): the record is not read here. */
export function BrandPublicPage({ accountId }: { accountId: string }) {
  usePageCrumb(p.crumb);
  const { state, retry } = usePublicPage(accountId);
  if (state.kind === "ready") {
    return (
      <div className={RECORD_FRAME_CLASSES} data-public-page="ready">
        <PreviewFrame
          variant="strip"
          label={
            <>
              <b className="font-bold">{p.bannerTitle}</b> {p.banner}
            </>
          }
        >
          <SubmittedBody
            view={submittedPageOf(state.answer.preview, null)}
            logo={state.logoUrl}
          />
        </PreviewFrame>
      </div>
    );
  }
  return (
    <div className={RECORD_FRAME_CLASSES} data-public-page={state.kind}>
      <h1 tabIndex={-1} className="sr-only">
        {p.crumb}
      </h1>
      {state.kind === "waiting" ? (
        <Skeleton shape="card" label={p.loading} />
      ) : (
        <EmptyState
          kind="closed"
          icon={EyeOffIcon}
          title={p.unavailableTitle}
          body={p.unavailable}
          live
          action={
            <Button variant="secondary" onClick={retry}>
              {p.retry}
            </Button>
          }
        />
      )}
    </div>
  );
}

function SubmittedBody({
  view,
  logo,
}: {
  view: SubmittedPageView;
  logo: string | undefined;
}) {
  const glanceId = useId();
  return (
    <>
      <BrandHero
        name={view.name}
        logo={logo}
        className={SUBMITTED_HERO_CLASSES}
        badge={
          view.verified ? (
            <StatusBadge tone="verified" icon={BadgeCheckIcon}>
              {t.badge}
            </StatusBadge>
          ) : undefined
        }
        meta={view.meta}
        tagline={view.tagline ?? undefined}
      />
      <div className={READING_LAYOUT_CLASSES}>
        <div className={READING_MAIN_CLASSES}>
          {view.glance.length === 0 ? null : (
            <section
              aria-labelledby={glanceId}
              className={sectionClasses("reading", false)}
              data-submitted-section="glance"
            >
              <h2 id={glanceId} className="sr-only">
                {t.glanceTitle}
              </h2>
              <div className={submittedGlanceClasses(view.glance.length)}>
                <KeyFigures variant="figures" items={view.glance} />
              </div>
            </section>
          )}
          {view.presentation === null ? null : (
            <Presentation text={view.presentation} />
          )}
          {view.looking.length === 0 ? null : (
            <Section
              variant="reading"
              title={t.looking.title}
              data-submitted-section="looking"
            >
              <div className="grid gap-5 form:grid-cols-2">
                {view.looking.map((group) => (
                  <div key={group.key} className="flex flex-col gap-2">
                    <h3 className={CARD_TITLE}>{group.title}</h3>
                    <ChipList items={group.items} label={group.title} />
                  </div>
                ))}
              </div>
            </Section>
          )}
          <Section
            variant="reading"
            title={t.work.title}
            data-submitted-section="work"
          >
            {view.work.length === 0 ? null : (
              <PropertyList
                size="md"
                labelWidth="reading"
                className="max-sm:grid-cols-1"
                items={view.work.map((line) => ({
                  label: line.label,
                  value: line.internal ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {line.value}
                      <LayerBadge layer="internal" label={t.internal} />
                    </span>
                  ) : (
                    line.value
                  ),
                }))}
              />
            )}
            <p className="text-sm text-text-secondary">{t.work.terms}</p>
          </Section>
        </div>
      </div>
    </>
  );
}

/** The presentation, cut at four lines; the button only when the text overflows them, as a creator has it. */
function Presentation({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const titleId = useId();
  const textId = useId();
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
      data-submitted-section="presentation"
    >
      <h2 id={titleId} className={sectionTitleClasses("reading")}>
        {t.presentation}
      </h2>
      <p
        ref={paragraph}
        id={textId}
        className={cn(
          SUBMITTED_PRESENTATION_CLASSES,
          !open && SUBMITTED_CLAMP_CLASSES,
        )}
      >
        {text}
      </p>
      {overflows || open ? (
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={textId}
          className="self-start"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t.less : t.more}
        </Button>
      ) : null}
    </section>
  );
}
