"use client";

// The anonymous profile of a creator, opened from its record in a tab of its own (E06-Q05, EC-RUK-03-1;
// proto-bo-fiche-compte.html, state `createur`, « Voir le profil anonyme »; jalons/ruk/modele-archi.md §3,
// modele-ux.md §2, modele-secu.md S4). The band says what it is; then the alias, the short title and the bio, the
// first visuals (those the record has drawn, the others a neutral frame « Image non chargée »), the rows of the
// profile, the networks with their bands and badges, the audience, the offer, in the order of the preview of apps/web.
// Nothing is called: the values come from the record (use-anonymous-profile.ts), and without it the page says so, with
// no way back to the record (a logged read). The lines are account-anonymous-view.ts.
import { useId } from "react";
import { messages } from "@/messages/fr";
import { RECORD_FRAME_CLASSES } from "./bo-classes";
import {
  anonymousProfileOf,
  type AnonymousProfileView,
  type AnonymousRow,
} from "./account-anonymous-view";
import { usePageCrumb } from "./Shell";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { EmptyState } from "./ui/EmptyState";
import { CARD_TITLE } from "./ui/heading-classes";
import { BadgeCheckIcon, EyeOffIcon, ImageOffIcon } from "./ui/icons";
import { PreviewFrame } from "./ui/PreviewFrame";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useAnonymousProfile } from "./use-anonymous-profile";

const t = messages.anonymousProfile;
const p = messages.accountRecord.preview;

const TITLE_CLASSES =
  "font-display text-title-page font-extrabold tracking-heading text-text-primary";
const HEADLINE_CLASSES = "text-md font-semibold text-text-primary";
const BIO_CLASSES = "whitespace-pre-line text-text-secondary";
const NOTE_CLASSES = "text-xs text-text-secondary";
/** The frames of the visuals, as those of the record (E06.2-S09; B §1): 112 px at least, 4:3, a gap of 8 px. */
const VISUALS_CLASSES =
  "grid grid-cols-[repeat(auto-fill,minmax(var(--size-bo-thumb-min),1fr))] gap-2";
const VISUAL_FRAME_CLASSES =
  "relative flex aspect-4/3 flex-col items-center justify-center gap-1 overflow-hidden rounded-card bg-surface-raised p-2 text-center text-xs text-text-tertiary";
const VISUAL_IMAGE_CLASSES = "absolute inset-0 size-full object-cover";

export function CreatorAnonymousPage({ accountId }: { accountId: string }) {
  usePageCrumb(t.crumb);
  const { state, retry } = useAnonymousProfile(accountId);
  if (state.kind === "ready") {
    return (
      <div className={RECORD_FRAME_CLASSES} data-anonymous-profile="ready">
        <PreviewFrame
          variant="strip"
          label={
            <>
              <b className="font-bold">{t.bannerTitle}</b> {t.banner}
            </>
          }
        >
          <AnonymousBody
            view={anonymousProfileOf(state.answer.preview)}
            pictures={state.pictures}
          />
        </PreviewFrame>
      </div>
    );
  }
  return (
    <div className={RECORD_FRAME_CLASSES} data-anonymous-profile={state.kind}>
      <h1 tabIndex={-1} className="sr-only">
        {t.crumb}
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

function Rows({ rows }: { rows: readonly AnonymousRow[] }) {
  return (
    <PropertyList
      size="md"
      labelWidth="reading"
      className="max-sm:grid-cols-1"
      items={rows.map((line) => ({ label: line.label, value: line.value }))}
    />
  );
}

function AnonymousBody({
  view,
  pictures,
}: {
  view: AnonymousProfileView;
  pictures: ReadonlyMap<string, string>;
}) {
  const visualsId = useId();
  return (
    <>
      <header className="flex flex-col gap-2" data-anonymous-section="head">
        <h1 tabIndex={-1} className={TITLE_CLASSES}>
          {view.alias}
        </h1>
        {view.headline === null ? null : (
          <p className={HEADLINE_CLASSES}>{view.headline}</p>
        )}
        {view.bio === null ? null : <p className={BIO_CLASSES}>{view.bio}</p>}
      </header>
      {view.visuals.length === 0 ? null : (
        <ul
          id={visualsId}
          aria-label={t.visualsLabel}
          className={VISUALS_CLASSES}
          data-anonymous-section="visuals"
        >
          {view.visuals.map((visual) => {
            const url = pictures.get(visual.id);
            return (
              <li
                key={visual.id}
                className={VISUAL_FRAME_CLASSES}
                data-anonymous-visual={url === undefined ? "missing" : "held"}
              >
                {url === undefined ? (
                  <>
                    <ImageOffIcon
                      aria-hidden="true"
                      className="size-(--size-icon-md)"
                    />
                    <span className="sr-only">{visual.name}</span>
                    <span>{t.imageMissing}</span>
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL of a picture the record drew
                  <img
                    src={url}
                    alt={visual.name}
                    className={VISUAL_IMAGE_CLASSES}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {view.profile.length === 0 ? null : (
        <div data-anonymous-section="profile">
          <Rows rows={view.profile} />
        </div>
      )}
      {view.networks.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.sections.networks}
          data-anonymous-section="networks"
        >
          <ul className="flex flex-col gap-5">
            {view.networks.map((network, at) => (
              <li
                key={`${network.code}-${String(at)}`}
                className="flex flex-col gap-2"
              >
                <h3
                  className={cn(
                    CARD_TITLE,
                    "flex flex-wrap items-baseline gap-x-2",
                  )}
                >
                  <span>{network.name}</span>
                  {network.primary ? (
                    <span className="text-sm text-text-secondary">
                      {messages.accountCreator.primary}
                    </span>
                  ) : null}
                </h3>
                {network.badges.length === 0 ? null : (
                  <span className="flex flex-wrap gap-2">
                    {network.badges.map((badge) => (
                      <StatusBadge
                        key={badge.level}
                        tone="verified"
                        icon={BadgeCheckIcon}
                      >
                        {badge.text}
                      </StatusBadge>
                    ))}
                  </span>
                )}
                {network.metrics.length === 0 ? null : (
                  <Rows rows={network.metrics} />
                )}
                <p className={NOTE_CLASSES}>{network.figures}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {view.audience.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.sections.audience}
          data-anonymous-section="audience"
        >
          <Rows rows={view.audience} />
        </Section>
      )}
      {view.offer.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.sections.offer}
          data-anonymous-section="offer"
        >
          <Rows rows={view.offer} />
        </Section>
      )}
    </>
  );
}
