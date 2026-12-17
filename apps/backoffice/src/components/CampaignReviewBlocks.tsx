"use client";

// The blocks of a campaign that only read (docs/mvp/09 RG5, RG21 to RG23, RG85, RG87, RG95; 17b §3.8;
// jalons/l3c/modele.md §1; L3C-08). The dossier of the decision screen of queue 7, block by block in the order of
// the frame (RUJ-07; E05.3-S02 to S07; E05c §2; modele-ux.md §6): « À savoir » (the alerts, the review of a sensitive
// sector, the second opinion), the brief in plain text, never cut, the campaign and its photos, the brand; and how a
// closed entry ended, in the column. The record of a campaign has its own layout (`CampaignRecordBlocks`).
// Everything an agent needs to decide is on one screen. The budget is read by the label of its band alone
// (D78): no figure, no total.
import type { OpenCampaignEntryResponse } from "@influx/contracts/campaign-review";
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import { cn, HELP_CLASSES } from "./auth-classes";
import {
  brandFacts,
  briefOf,
  campaignFacts,
  closedLines,
  firstOpinionOf,
  knowAlerts,
  reviewBanner,
  type Fact,
} from "./campaign-review-view";
import type { ClaimedMode } from "./claimed-entry-view";
import { ClosedSummary, KnowLine, KnowSection } from "./DossierParts";
import { ErrorNotice } from "./ErrorNotice";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";

const t = messages.campaignReview;

/** The brief in a frame of its own: plain text, every line break kept, long words broken, never cut. */
const BRIEF_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3",
  "text-sm break-words whitespace-pre-wrap text-text-primary",
);

/** The brief under its sentence: a text node, never markup, never truncated (17b §3.8). */
function BriefText({
  view,
}: {
  view: Pick<OpenCampaignEntryResponse, "campaign">;
}) {
  const brief = briefOf(view);
  return (
    <>
      <p className={HELP_CLASSES}>{t.brief.lead}</p>
      {brief === null ? (
        <p className="text-sm text-text-primary">{t.brief.empty}</p>
      ) : (
        <p data-campaign-brief className={BRIEF_CLASSES}>
          {brief}
        </p>
      )}
    </>
  );
}

// --- The dossier of the decision screen (RUJ-07; E05c §2): « À savoir », the brief, the campaign, the brand. --

/**
 * The note of the requested second opinion (modele §1, D84): served to the holder of the live claim only, the
 * requester included. A reader who is not the holder is told so, rather than shown a block that looks empty.
 */
function OpinionNote({
  view,
  mode,
}: {
  view: OpenCampaignEntryResponse;
  mode: ClaimedMode;
}) {
  if (view.entry.review.phase !== "second_opinion" || mode === "closed") {
    return null;
  }
  const opinion = firstOpinionOf(view);
  return (
    <Section
      variant="bo"
      as="h3"
      title={t.enhanced.opinionTitle}
      data-review-block="opinion"
    >
      {opinion === null ? (
        <p className="text-sm text-text-primary">
          {t.enhanced.opinionHolderOnly}
        </p>
      ) : (
        <>
          <p
            data-first-opinion
            className="text-sm whitespace-pre-wrap text-text-primary"
          >
            {opinion}
          </p>
          <p className={HELP_CLASSES}>{t.enhanced.opinionNote}</p>
        </>
      )}
    </Section>
  );
}

/**
 * « À savoir » (E05.3-S02, S03, S07): the alerts of detection and of duplicate, the review of a sensitive sector,
 * the note of a requested second opinion, the suspension the API said when publishing. Informative, never a refusal.
 */
export function KnowBlock({
  view,
  mode,
  suspended,
}: {
  view: OpenCampaignEntryResponse;
  mode: ClaimedMode;
  suspended: boolean;
}) {
  const review = reviewBanner(view, mode);
  return (
    <KnowSection
      alerts={knowAlerts(view)}
      none={t.alerts.none}
      intro={view.alerts.length === 0 ? null : t.alerts.intro}
      kind={null}
    >
      {review?.lines.map((line) => (
        <KnowLine key={line}>{line}</KnowLine>
      ))}
      <OpinionNote view={view} mode={mode} />
      {suspended ? <ErrorNotice>{t.suspended.text}</ErrorNotice> : null}
    </KnowSection>
  );
}

/** « Le brief » (E05.3-S06). */
export function BriefSection({
  view,
}: {
  view: Pick<OpenCampaignEntryResponse, "campaign">;
}) {
  return (
    <Section variant="bo" title={t.sections.brief} data-review-block="brief">
      <BriefText view={view} />
    </Section>
  );
}

function properties(facts: readonly Fact[]) {
  return facts.map((fact) => ({
    label: fact.label,
    value: fact.multiline ? (
      <span className="whitespace-pre-wrap">{fact.value}</span>
    ) : (
      fact.value
    ),
  }));
}

/** « La campagne » (E05.3-S05): the fields as submitted, the budget by its band alone (D78), then the photos. */
export function CampaignSection({
  view,
  children,
}: {
  view: Pick<OpenCampaignEntryResponse, "campaign">;
  children: ReactNode;
}) {
  return (
    <Section
      variant="bo"
      title={t.sections.campaign}
      data-review-block="campaign"
    >
      <PropertyList items={properties(campaignFacts(view))} />
      <p className={HELP_CLASSES}>{t.budgetNote}</p>
      {children}
    </Section>
  );
}

/** « La marque » (E05.3-S04); its record is the head's « Fiche du compte ». */
export function BrandSection({
  view,
}: {
  view: Pick<OpenCampaignEntryResponse, "brand">;
}) {
  return (
    <Section variant="bo" title={t.sections.brand} data-review-block="brand">
      <PropertyList items={properties(brandFacts(view))} />
    </Section>
  );
}

/** How a closed entry ended, in the column: who, when, the reason, the message the brand received. */
export function ClosedBlock({ view }: { view: OpenCampaignEntryResponse }) {
  const message = view.entry.decision?.memberMessage ?? null;
  return (
    <ClosedSummary
      lines={closedLines(view)}
      message={
        message === null ? null : { label: t.closed.message, text: message }
      }
      comment={null}
    />
  );
}
