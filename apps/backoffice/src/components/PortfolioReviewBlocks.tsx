"use client";

// The dossier of the decision screen of queue 3, block by block in the order of the frame (RUJ-06; E05.4-S02 to S05;
// E05c §2; modele-ux.md §6; docs/mvp/07 RG77 to RG85, RG93, RG95 to RG97; 17b §2.4, §2.5; jalons/l2g/modele.md §1
// points 2, 10, 12; L2G-16): « À savoir », the visual (read on demand, journaled) beside the grid of RG79 as it is
// written, the caption with its declaration, the facts of the visual and of its profile, and how a closed entry
// ended, in the column. Everything an agent needs to decide is on one screen, the image and the grid side by side on
// a workstation.
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { readPortfolioEntryImage } from "./backoffice-api";
import { TABLE_CLASSES, TD_CLASSES, TH_CLASSES } from "./bo-classes";
import { CreatorVisual } from "./CreatorVisual";
import { DenseTableRegion } from "./DenseTableRegion";
import { AlertBadge, ClosedSummary, KnowSection } from "./DossierParts";
import {
  alertLine,
  captionWords,
  closedLines,
  gridRows,
  portfolioFacts,
  type PortfolioReviewView,
} from "./portfolio-review-view";
import type { VisualDisplay } from "./use-visual-display";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";

const t = messages.portfolioReview;

export function KnowBlock({ view }: { view: PortfolioReviewView }) {
  return (
    <KnowSection
      alerts={view.alerts.map(alertLine)}
      none={t.alerts.none}
      intro={t.alerts.intro}
      kind={null}
    />
  );
}

/** The visual (left) and the grid of RG79 (right): the two things a moderation reads at once. */
export function VisualAndGridBlock({
  view,
  canRead,
  display,
}: {
  view: PortfolioReviewView;
  canRead: boolean;
  display: VisualDisplay;
}) {
  const rows = gridRows();
  return (
    <div className="grid items-start gap-5 border-t-(length:--border-width-thin) border-border-default xl:grid-cols-2">
      <Section
        variant="bo"
        title={t.sections.visual}
        divider={false}
        data-review-block="visual"
      >
        <p className={HELP_CLASSES}>
          {canRead ? t.visual.lead : t.visual.holderOnly}
        </p>
        {canRead ? (
          <div data-visual={view.item.id}>
            <CreatorVisual
              read={() => readPortfolioEntryImage(view.item.id)}
              position={t.visual.position}
              alt={t.visual.alt(view.account.alias)}
              showTicket={display.ticket}
              next={!display.shownIds.includes(view.item.id)}
              onShown={() => display.markShown(view.item.id)}
            />
          </div>
        ) : null}
      </Section>

      <Section
        variant="bo"
        title={t.sections.grid}
        divider={false}
        className="min-w-0"
        data-review-block="grid"
      >
        <p className={HELP_CLASSES}>{t.grid.lead}</p>
        <DenseTableRegion label={t.grid.tableLabel} bare>
          <table className={TABLE_CLASSES}>
            <caption className="sr-only">{t.grid.tableLabel}</caption>
            <thead>
              <tr>
                <th scope="col" className={TH_CLASSES}>
                  {t.grid.columns.control}
                </th>
                <th scope="col" className={TH_CLASSES}>
                  {t.grid.columns.rule}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.number} data-control={row.number}>
                  <th
                    scope="row"
                    className={`${TD_CLASSES} text-left font-semibold`}
                  >
                    {row.numbered}
                  </th>
                  <td className={TD_CLASSES}>{row.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DenseTableRegion>
        <p className="text-sm font-semibold text-text-primary">
          {t.grid.captionTitle}
        </p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-primary">
          {t.grid.captionRows.map((row) => (
            <li key={row.code}>{row.label}</li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

/** The caption (moderated text, 07 RG82) and the declaration that comes with it (RG83). */
export function CaptionBlock({ view }: { view: PortfolioReviewView }) {
  const words = captionWords(view);
  return (
    <Section
      variant="bo"
      title={t.sections.caption}
      data-review-block="caption"
    >
      <p className="text-sm text-text-secondary">
        <span className="font-semibold text-text-primary">
          {t.caption.label}
        </span>{" "}
        <span className="whitespace-pre-wrap">{words.caption}</span>
      </p>
      {view.alerts.length === 0 ? null : (
        <p>
          <AlertBadge label={messages.creatorReview.alerts.badge} />
        </p>
      )}
      <p className="text-sm text-text-primary">{words.declaration}</p>
    </Section>
  );
}

/** The facts of the visual and of its profile: an alias and a country, never a handle or a figure. */
export function FactsBlock({ view }: { view: PortfolioReviewView }) {
  return (
    <Section
      variant="bo"
      title={t.sections.profile}
      data-review-block="profile"
    >
      <PropertyList
        items={portfolioFacts(view).map((fact) => ({
          label: fact.label,
          value: fact.value,
        }))}
      />
    </Section>
  );
}

/** How a closed entry ended: who, when, the reason of the grid, the comment. */
export function ClosedBlock({ view }: { view: PortfolioReviewView }) {
  const comment = view.item.decision?.internalComment ?? null;
  return (
    <ClosedSummary
      lines={closedLines(view)}
      message={null}
      comment={
        comment === null ? null : { label: t.closed.comment, text: comment }
      }
    />
  );
}
