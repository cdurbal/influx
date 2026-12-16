"use client";

// The dossier of the decision screen of queue 2, block by block in the order of the frame (RUJ-06; E05.2-S02 to S06;
// E05c §2; modele-ux.md §6; docs/mvp/07 RG9, RG10, RG49, RG77, RG93 to RG96; 17b §2.4, §2.5; jalons/l2g/modele.md
// §1 points 6, 10, 12; L2G-15): « À savoir », « À contrôler » (a revision only: the proposed value, « Modifié » and
// « Avant », no question, E05c-Q04), the visuals (read on demand), the network lines with their exact figures in the
// identified view (C62: the opening that served them is logged), the facts of the profile with the empty ones
// grouped, and how a closed entry ended, in the column. Everything an agent needs to decide, without another screen.
import type { OpenCreatorEntryResponse } from "@influx/contracts/creator-queues";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { readCreatorEntryVisual } from "./backoffice-api";
import {
  alertLine,
  closedLines,
  isAlerted,
  knowSentence,
  lineBlock,
  profileBlock,
  profileTitle,
  revisionRows,
  visualFacts,
  visualName,
  type CreatorField,
} from "./creator-review-view";
import { CreatorVisual } from "./CreatorVisual";
import { AlertBadge, ClosedSummary, KnowSection } from "./DossierParts";
import type { VisualDisplay } from "./use-visual-display";
import { IdentifiedMark, IdentifiedView } from "./ui/IdentifiedView";
import { PropertyList } from "./ui/PropertyList";
import { ReviewChecks } from "./ui/ReviewChecks";
import { Section } from "./ui/Section";
import { formatTime } from "./view-model";

const t = messages.creatorReview;
const shared = messages.queueReview;

const UNSET_CLASSES = "text-sm text-text-tertiary";

export function KnowBlock({ view }: { view: OpenCreatorEntryResponse }) {
  return (
    <KnowSection
      alerts={view.alerts.map((alert) =>
        alertLine(alert, view.profile.visuals),
      )}
      none={t.alerts.none}
      intro={t.alerts.intro}
      kind={knowSentence(view)}
    />
  );
}

/** « À contrôler »: what a revision changes; a first submission has nothing to set side by side. */
export function CheckBlock({ view }: { view: OpenCreatorEntryResponse }) {
  const rows = revisionRows(view);
  if (view.entry.kind === "submission" || rows.length === 0) {
    return null;
  }
  return (
    <Section
      variant="bo"
      title={shared.sections.check}
      data-review-block="check"
    >
      <ReviewChecks
        items={rows.map((row) => ({
          id: row.id,
          label: row.label,
          value: (
            <p
              className={
                row.multiline
                  ? "max-w-(--size-measure) whitespace-pre-wrap text-md"
                  : "max-w-(--size-measure) text-md"
              }
            >
              {row.proposed}
            </p>
          ),
          changed: {
            before: (
              <span className={row.multiline ? "whitespace-pre-wrap" : ""}>
                {row.validated}
              </span>
            ),
          },
          reasons: [],
          badges: row.alerted ? (
            <AlertBadge label={t.alerts.badge} />
          ) : undefined,
        }))}
        labels={{
          changed: shared.check.changed,
          before: shared.check.before,
          reasons: shared.check.reasonsMany,
        }}
      />
    </Section>
  );
}

/**
 * « Portfolio » (E05.2-S06): the visuals that count for the decision (pending or approved). Their moderation is queue
 * 3's: here they are read, one at a time and on demand, by the holder of the entry (D82 (7)).
 */
export function VisualsBlock({
  view,
  canRead,
  display,
}: {
  view: OpenCreatorEntryResponse;
  canRead: boolean;
  display: VisualDisplay;
}) {
  const { visuals } = view.profile;
  // ‹i› shows the first visual not displayed yet, in the creator's order
  const nextId = visuals.find(
    (visual) => !display.shownIds.includes(visual.id),
  )?.id;
  return (
    <Section
      variant="bo"
      title={t.sections.visuals}
      data-review-block="visuals"
    >
      <p className={HELP_CLASSES}>{t.visuals.lead}</p>
      {visuals.length === 0 ? (
        <p className="text-sm text-text-primary">{t.visuals.none}</p>
      ) : (
        <>
          <p className={HELP_CLASSES}>
            {canRead ? t.visuals.showHelp : t.visuals.holderOnly}
          </p>
          <ul className="flex flex-col gap-4">
            {visuals.map((visual) => {
              const position = visualName(visuals, visual.id);
              return (
                <li
                  key={visual.id}
                  data-visual={visual.id}
                  className="flex flex-col items-start gap-2"
                >
                  <p className="text-sm text-text-primary">
                    <span className="font-semibold">{position}</span>
                    {t.visuals.separator}
                    {visualFacts(visual).slice(1).join(t.visuals.separator)}
                  </p>
                  <p className="text-sm text-text-secondary">
                    <span className="font-semibold">
                      {t.visuals.captionLabel}
                    </span>{" "}
                    <span className="whitespace-pre-wrap">
                      {visual.caption ?? t.visuals.noCaption}
                    </span>
                  </p>
                  {isAlerted(view.alerts, "portfolio_caption", visual.id) ? (
                    <AlertBadge label={t.alerts.badge} />
                  ) : null}
                  {canRead ? (
                    <CreatorVisual
                      read={() =>
                        readCreatorEntryVisual(view.entry.id, visual.id)
                      }
                      position={position}
                      alt={t.visuals.alt(position, view.profile.alias)}
                      showTicket={display.ticket}
                      next={visual.id === nextId}
                      onShown={() => display.markShown(visual.id)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Section>
  );
}

/** « Réseaux et chiffres exacts » (E05.2-S04): layer I, in the identified view, its hat saying the logged read. */
export function LinesBlock({ view }: { view: OpenCreatorEntryResponse }) {
  const { lines } = view.profile;
  return (
    <Section
      variant="bo"
      title={
        <>
          {t.sections.lines}
          <IdentifiedMark label={t.parenthesized(t.markerLabel)} />
        </>
      }
      data-review-block="lines"
    >
      <IdentifiedView
        variant="block"
        label={shared.contact.label}
        hat={shared.contact.hat(formatTime(view.asOf))}
      >
        <p className="text-xs text-text-secondary">{t.lines.lead}</p>
        {lines.length === 0 ? (
          <p className="text-sm text-text-primary">{t.lines.none}</p>
        ) : (
          lines.map((line) => {
            const shown = lineBlock(line);
            return (
              <div key={shown.id} className="flex flex-col gap-2">
                <h3 className="font-display text-sm font-bold text-text-primary">
                  {shown.title}
                </h3>
                <PropertyList
                  items={shown.facts.map((fact) => ({
                    label: fact.label,
                    value: fact.mono ? (
                      <span className="break-all">{fact.value}</span>
                    ) : (
                      fact.value
                    ),
                  }))}
                />
                {shown.unset === null ? null : (
                  <p className={UNSET_CLASSES}>{shown.unset}</p>
                )}
              </div>
            );
          })
        )}
      </IdentifiedView>
    </Section>
  );
}

/** « Profil » (E05.2-S03): the profile as validated (07 RG9), or as submitted for the first time. */
export function ProfileBlock({ view }: { view: OpenCreatorEntryResponse }) {
  const block = profileBlock(view);
  const proposed = new Set<CreatorField>(
    view.revisions.map((revision) => revision.field),
  );
  return (
    <Section
      variant="bo"
      title={profileTitle(view)}
      data-review-block="profile"
    >
      <PropertyList
        items={block.facts.map((fact) => ({
          label: fact.label,
          value: fact.multiline ? (
            <span className="whitespace-pre-wrap">{fact.value}</span>
          ) : (
            fact.value
          ),
          mark:
            fact.field === null ? undefined : (
              <>
                {proposed.has(fact.field) ? (
                  <span className="text-text-secondary">
                    {t.parenthesized(t.pendingChange)}
                  </span>
                ) : null}
                {isAlerted(view.alerts, fact.field) ? (
                  <AlertBadge label={t.alerts.badge} />
                ) : null}
              </>
            ),
        }))}
      />
      {block.unset === null ? null : (
        <p className={UNSET_CLASSES}>{block.unset}</p>
      )}
    </Section>
  );
}

/** How a closed entry ended: who, when, the reason, the message the creator received, the comment. */
export function ClosedBlock({ view }: { view: OpenCreatorEntryResponse }) {
  const decision = view.entry.decision;
  return (
    <ClosedSummary
      lines={closedLines(view)}
      message={
        decision?.memberMessage == null
          ? null
          : { label: t.closed.message, text: decision.memberMessage }
      }
      comment={
        decision?.internalComment == null
          ? null
          : { label: t.closed.comment, text: decision.internalComment }
      }
    />
  );
}
