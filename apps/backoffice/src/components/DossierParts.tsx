"use client";

// The parts the dossiers of the decision screens share (RUJ-06; E05c §2, rules 2 and 6; modele-ux.md §5):
// « À savoir » first, the alerts in words then what kind of entry it is; the badge of the line an alert names;
// how a closed entry ended, in the column. They only draw: the words are each screen's.
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import { StatusBadge } from "./ui/StatusBadge";

const LINE_CLASSES = "flex items-start gap-2 text-sm text-text-secondary";
const LINE_ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";

/** A sentence of « À savoir » that alerts of nothing: what kind of entry this is. */
export function KnowLine({ children }: { children: ReactNode }) {
  return (
    <p className={LINE_CLASSES}>
      <InfoIcon aria-hidden="true" className={LINE_ICON_CLASSES} />
      {children}
    </p>
  );
}

/** « À savoir » (E05.1-S07 to S09): the alerts in words or none, then the kind of entry where it is said. */
export function KnowSection({
  alerts,
  none,
  intro,
  kind,
  children,
}: {
  alerts: readonly string[];
  none: string;
  /** What the alerts are; null where none of the lines is one it speaks of. */
  intro: string | null;
  kind: string | null;
  /** What a queue says more, under the alerts and the kind (RUJ-07: the review of a campaign). */
  children?: ReactNode;
}) {
  return (
    <Section
      variant="bo"
      title={messages.queueReview.sections.know}
      data-review-block="know"
    >
      {alerts.length === 0 ? (
        <p className={LINE_CLASSES}>
          <CircleCheckIcon
            aria-hidden="true"
            className={`${LINE_ICON_CLASSES} text-feedback-success-icon`}
          />
          {none}
        </p>
      ) : (
        <>
          {alerts.map((alert, at) => (
            <p key={at} className={LINE_CLASSES}>
              <TriangleAlertIcon
                aria-hidden="true"
                className={`${LINE_ICON_CLASSES} text-feedback-warning-icon`}
              />
              {alert}
            </p>
          ))}
          {intro === null ? null : <p className={LINE_CLASSES}>{intro}</p>}
        </>
      )}
      {kind === null ? null : <KnowLine>{kind}</KnowLine>}
      {children}
    </Section>
  );
}

/** « Alerte » on the line of the field an alert names (modele-ux.md §5): a word and a sign, never a colour. */
export function AlertBadge({ label }: { label: string }) {
  return (
    <StatusBadge tone="warning" icon={TriangleAlertIcon}>
      {label}
    </StatusBadge>
  );
}

/** A text of a closed entry; `auto` where a member's own words may read right to left. */
type ClosedText = { label: string; text: string; auto?: boolean };

/** How a closed entry ended (B §5: in the column): who, when, the reason, the message the member received. */
export function ClosedSummary({
  lines,
  message,
  comment,
}: {
  lines: readonly string[];
  message: ClosedText | null;
  comment: ClosedText | null;
}) {
  return (
    <div data-review-closed="" className="flex flex-col gap-2">
      {lines.map((line) => (
        <p key={line} className="text-sm text-text-primary">
          {line}
        </p>
      ))}
      {[message, comment].map((part) =>
        part === null ? null : (
          <div key={part.label} className="flex flex-col gap-1 text-sm">
            <p className="font-semibold text-text-primary">{part.label}</p>
            <p
              dir={part.auto === true ? "auto" : undefined}
              className="break-words whitespace-pre-wrap text-text-secondary"
            >
              {part.text}
            </p>
          </div>
        ),
      )}
    </div>
  );
}
