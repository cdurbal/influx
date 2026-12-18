"use client";

// The sections a CREATOR adds to its record (E06.2-S06 to S10, S16; proto-bo-fiche-compte.html, state `createur`; 07
// RG71, RG4, RG88; 15 RG40, RG42 amended by D111; 17b §3.6; jalons/ruk/modele-archi.md §2 point 03, modele-ux.md §2,
// modele-secu.md §3): « Profil » (its state, its completeness, the fields waiting, the rates no one entered (D78), the
// decisions in sentences), « Réseaux et audience » in the identified view (C62, RUCS-5: the handles and the exact
// figures, their date and their source, the main line starred, the line waiting for a decision said in words, the
// audience of the main line) and « Portfolio » (the counts, the approved visuals in frames of 4:3 read at the agent's
// gesture only, RU-42, and the queue narrowed to the profile). The opening of the record journals what it serves
// (RG40); a visual is one more logged read, at its gesture (use-creator-visuals.ts). Words: account-creator-view.ts.
// No price, no rate, no amount (D48, D78).
import {
  ACCOUNT_CREATOR_DECISIONS_MAX,
  type AccountCreator,
} from "@influx/contracts/backoffice-accounts";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import {
  audienceWords,
  creatorDecisionItemsOf,
  creatorFactsOf,
  networkRows,
  portfolioWords,
  visualsOf,
  type CreatorVisualView,
} from "./account-creator-view";
import { profileFilterHref } from "./portfolio-queue-view";
import { ActionLink } from "./ui/ActionLink";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { IdentifiedMark, IdentifiedView } from "./ui/IdentifiedView";
import { StarIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { Timeline } from "./ui/Timeline";
import type { CreatorVisualState, CreatorVisuals } from "./use-creator-visuals";

const t = messages.accountCreator;
const r = messages.accountRecord;
const b = messages.accountBrand;

/** The facts on one line (E06.2-S06), as those of a brand: a label in tertiary text over its value in semibold. */
const FACTS_CLASSES = "flex flex-wrap gap-x-6 gap-y-2 text-sm";
const FACT_LABEL_CLASSES = "text-xs font-semibold text-text-tertiary";
const FACT_VALUE_CLASSES = "font-semibold text-text-primary";
const FACT_PLAIN_CLASSES = "text-text-secondary";
const OVERLINE_CLASSES =
  "mt-2 font-display text-xs font-bold uppercase tracking-overline text-text-tertiary";
const HELP_CLASSES = "text-sm text-text-secondary";
const NOTE_CLASSES = "text-xs text-text-secondary";
const SUB_CLASSES = "block text-xs text-text-secondary";
const STAR_CLASSES =
  "ml-1 inline size-(--size-icon-sm) align-text-bottom text-network-primary";

/** The frames of the visuals (E06.2-S09; B §1): 112 px at least, 4:3, a gap of 8 px. */
const THUMBS_CLASSES =
  "grid grid-cols-[repeat(auto-fill,minmax(var(--size-bo-thumb-min),1fr))] gap-2";
const THUMB_FRAME_CLASSES =
  "relative flex aspect-4/3 flex-col items-center justify-center gap-1 overflow-hidden rounded-card bg-surface-raised p-2 text-center";
const THUMB_IMAGE_CLASSES = "absolute inset-0 size-full object-cover";
const THUMB_CAPTION_CLASSES = "text-xs text-text-tertiary";

export function CreatorProfileSection({
  creator,
  now,
}: {
  creator: AccountCreator | null;
  now: Date;
}) {
  return (
    <Section title={b.profileTitle} variant="bo" data-record-section="profile">
      {creator === null ? (
        <p className={HELP_CLASSES}>{r.profile.unset}</p>
      ) : (
        <>
          <dl className={FACTS_CLASSES}>
            {creatorFactsOf(creator.profile).map((fact) => (
              <div key={fact.key} className="flex flex-col gap-(--size-nudge)">
                <dt className={FACT_LABEL_CLASSES}>{fact.label}</dt>
                <dd
                  className={
                    fact.key === "rates"
                      ? FACT_PLAIN_CLASSES
                      : FACT_VALUE_CLASSES
                  }
                >
                  {fact.complete === true ? (
                    <StatusBadge tone="success">{fact.value}</StatusBadge>
                  ) : (
                    fact.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className={OVERLINE_CLASSES}>{r.profile.decisions}</p>
          <Timeline
            groups={[
              {
                items: creatorDecisionItemsOf(creator.profile.decisions, now),
              },
            ]}
            emptyLabel={b.decisionsEmpty}
          />
          {creator.profile.hasMoreDecisions ? (
            <p className={HELP_CLASSES}>
              {b.more(ACCOUNT_CREATOR_DECISIONS_MAX)}
            </p>
          ) : null}
        </>
      )}
    </Section>
  );
}

/**
 * The six columns of the networks sit in the main column of the record, 516 px wide at 1 280: with the cells at 12 px
 * each side the head of « Comm. moy. » and the others left no room, and a font a little wider pushed the last column
 * under the scroll (RUKU-1, CI). Cells at 8 px give the table 48 px of reserve, the words and the figures unchanged.
 */
const NETWORKS_TABLE_CLASSES = "[--spacing-bo-cell-x:var(--spacing-2)]";

/**
 * A figure of the table of the networks. « non renseigné » of a network not yet measured is smaller and softer than
 * a figure, and wraps on two lines: at 14 px on one line it held three columns at 107 px, which pushed the last one
 * under the scroll at 1 280 (RUKU-1). The words stay.
 */
function FigureCell({ figure }: { figure: string }) {
  return (
    <span
      className={
        figure === messages.queueReview.unset
          ? "text-xs whitespace-normal text-text-secondary"
          : undefined
      }
    >
      {figure}
    </span>
  );
}

export function CreatorNetworksSection({
  creator,
  now,
}: {
  creator: AccountCreator;
  now: Date;
}) {
  const rows = networkRows(creator.networks, now);
  const audience = audienceWords(creator.networks);
  return (
    <Section
      title={
        <>
          {t.networksTitle}
          <IdentifiedMark
            label={messages.queueReview.parenthesized(t.markLabel)}
          />
        </>
      }
      variant="bo"
      data-record-section="networks"
    >
      <IdentifiedView
        variant="block"
        label={t.identifiedLabel}
        hat={t.networksHat}
      >
        {rows.length === 0 ? (
          <p className={HELP_CLASSES}>{t.noNetwork}</p>
        ) : (
          <DenseTable
            caption={t.tableLabel}
            framed
            surface="identified"
            className={NETWORKS_TABLE_CLASSES}
            columns={[
              { id: "network", label: t.columns.network },
              { id: "followers", label: t.columns.followers, align: "end" },
              { id: "posts", label: t.columns.posts, align: "end" },
              { id: "comments", label: t.columns.comments, align: "end" },
              { id: "engagement", label: t.columns.engagement, align: "end" },
              { id: "measure", label: t.columns.measure },
            ]}
            rows={rows.map((row) => ({
              id: row.id,
              attributes: { "data-creator-network": "" },
              cells: [
                <span key="network" className="whitespace-normal">
                  <span className="font-semibold">{row.network}</span>
                  {row.primary ? (
                    <>
                      <StarIcon aria-hidden="true" className={STAR_CLASSES} />
                      <span className="sr-only">
                        {" "}
                        {messages.queueReview.parenthesized(t.primary)}
                      </span>
                    </>
                  ) : null}
                  {row.handle === null ? null : (
                    <span className={`${SUB_CLASSES} wrap-anywhere`}>
                      {row.handle}
                    </span>
                  )}
                  {row.awaiting ? (
                    <span className={SUB_CLASSES}>{t.unlisted}</span>
                  ) : null}
                </span>,
                <FigureCell key="followers" figure={row.followers} />,
                <FigureCell key="posts" figure={row.posts} />,
                <FigureCell key="comments" figure={row.comments} />,
                <FigureCell key="engagement" figure={row.engagement} />,
                <span key="measure" className="whitespace-normal tabular-nums">
                  {row.measuredAt}
                  <span
                    className={
                      row.observed
                        ? "block text-xs text-verified-text"
                        : SUB_CLASSES
                    }
                  >
                    {row.source}
                  </span>
                </span>,
              ],
            }))}
            state="ready"
          />
        )}
        <p className={NOTE_CLASSES}>
          {audience === null ? t.networksLead : `${audience} ${t.networksLead}`}
        </p>
      </IdentifiedView>
    </Section>
  );
}

/** One frame of the portfolio: empty until the gesture, then the visual, its reading or its failure. */
function CreatorThumb({
  visual,
  state,
  onOpen,
  caption,
}: {
  visual: CreatorVisualView;
  state: CreatorVisualState;
  onOpen: () => void;
  caption: string;
}) {
  const image = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    if (state.kind === "ready") {
      // the button that held the focus is gone: the keyboard lands on what it opened
      image.current?.focus();
    }
  }, [state.kind]);
  return (
    <figure className="flex flex-col gap-1" data-creator-visual={state.kind}>
      <div className={THUMB_FRAME_CLASSES}>
        {state.kind === "idle" ? (
          <Button
            type="button"
            variant="secondary"
            aria-label={t.visualShowName(visual.name)}
            onClick={onOpen}
          >
            {t.visualShow}
          </Button>
        ) : null}
        {state.kind === "loading" ? (
          <Skeleton shape="photo" label={t.visualLoading(visual.name)} />
        ) : null}
        {state.kind === "failed" ? (
          <>
            <p role="status" className={NOTE_CLASSES}>
              {t.visualFailed}
            </p>
            <Button
              type="button"
              variant="text"
              aria-label={t.visualRetryName(visual.name)}
              onClick={onOpen}
            >
              {t.visualRetry}
            </Button>
          </>
        ) : null}
        {state.kind === "ready" ? (
          // eslint-disable-next-line @next/next/no-img-element -- a blob: URL built from the API's bytes
          <img
            ref={image}
            src={state.url}
            alt={visual.name}
            tabIndex={-1}
            className={THUMB_IMAGE_CLASSES}
          />
        ) : null}
      </div>
      <figcaption className={THUMB_CAPTION_CLASSES}>{caption}</figcaption>
    </figure>
  );
}

export function CreatorPortfolioSection({
  accountId,
  creator,
  visuals,
}: {
  accountId: string;
  creator: AccountCreator;
  visuals: CreatorVisuals;
}) {
  const count = portfolioWords(creator.portfolio);
  const frames = visualsOf(creator.portfolio);
  const caption =
    creator.profile.status === "published"
      ? t.visualPublished
      : t.visualApproved;
  return (
    <Section
      title={t.portfolioTitle}
      variant="bo"
      count={count ?? undefined}
      data-record-section="portfolio"
    >
      {count === null ? (
        <p className={HELP_CLASSES}>{t.portfolioNone}</p>
      ) : null}
      {frames.length === 0 ? null : (
        <ul aria-label={t.visualsLabel} className={THUMBS_CLASSES}>
          {frames.map((visual) => (
            <li key={visual.id}>
              <CreatorThumb
                visual={visual}
                state={visuals.stateOf(visual.id)}
                onOpen={() => visuals.open(visual.id)}
                caption={caption}
              />
            </li>
          ))}
        </ul>
      )}
      {creator.portfolio.deposited + creator.portfolio.pending === 0 ? null : (
        <ActionLink variant="go" dense href={profileFilterHref(accountId)}>
          {t.openVisuals(creator.portfolio.deposited)}
        </ActionLink>
      )}
    </Section>
  );
}
