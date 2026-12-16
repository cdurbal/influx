"use client";

// The parts the dossiers of the decision screens share (RUJ-06; E05c §2, rules 2 and 6; modele-ux.md §5):
// « À savoir » first, the alerts in words then what kind of entry it is; the badge of the line an alert names;
// how a closed entry ended, in the column. They only draw: the words are each screen's.
import { messages } from "@/messages/fr";
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import { StatusBadge } from "./ui/StatusBadge";

const LINE_CLASSES = "flex items-start gap-2 text-sm text-text-secondary";
const LINE_ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";

/** « À savoir » (E05.1-S07 to S09): the alerts in words or none, then the kind of entry where it is said. */
export function KnowSection({
  alerts,
  none,
  intro,
  kind,
}: {
  alerts: readonly string[];
  none: string;
  intro: string;
  kind: string | null;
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
          <p className={LINE_CLASSES}>{intro}</p>
        </>
      )}
      {kind === null ? null : (
        <p className={LINE_CLASSES}>
          <InfoIcon aria-hidden="true" className={LINE_ICON_CLASSES} />
          {kind}
        </p>
      )}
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

/** How a closed entry ended (B §5: in the column): who, when, the reason, the message the member received. */
export function ClosedSummary({
  lines,
  message,
  comment,
}: {
  lines: readonly string[];
  message: { label: string; text: string } | null;
  comment: { label: string; text: string } | null;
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
            <p className="whitespace-pre-wrap text-text-secondary">
              {part.text}
            </p>
          </div>
        ),
      )}
    </div>
  );
}
