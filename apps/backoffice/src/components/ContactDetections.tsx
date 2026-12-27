"use client";

// The detections of a message, in the thread of an agent, and the three gestures that classify one (docs/mvp/12
// RG45, RG49, RG50; 17b §3.4.b « Coordonnées détectées »; 03 C(26); jalons/l4h/modele.md §3; L4H-10). Under the message,
// in clear: the type and the position of each detection, the warning the author had, never a copy of the text it
// covers; the message itself is not masked, blocked nor changed (D30). A detection not yet classified offers the
// three issues of RG50, once; the last one of a message closes its alert AL9, which the answer says. It only draws:
// the rules are the door's, and no member route reads these (RG50).
import type {
  DetectionReviewOutcome,
  DetectionRow,
  ReviewDetectionResponse,
} from "@influx/contracts/backoffice-safety";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { messages } from "@/messages/fr";
import { reviewDetection } from "./backoffice-api";
import {
  REVIEW_OPTIONS,
  alertClosedWords,
  detectionLine,
  failureWords,
  reviewedWords,
  sortedDetections,
  typeWords,
  warningWords,
} from "./contact-detections-view";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { TriangleAlertIcon } from "./ui/icons";
import { StatusBadge } from "./ui/StatusBadge";
import type { MessageDetectionsState } from "./use-message-detections";
import { formatDateTime } from "./view-model";

const t = messages.contactDetections;

/** The three issues of RG50 on one detection; the answer is handed back, the failure is said under the buttons. */
export function ReviewButtons({
  detection,
  onDone,
  className,
}: {
  detection: Pick<DetectionRow, "id" | "type">;
  onDone: (
    outcome: DetectionReviewOutcome,
    response: ReviewDetectionResponse,
  ) => void;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<DetectionReviewOutcome | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function classify(outcome: DetectionReviewOutcome) {
    if (busy !== null) {
      return;
    }
    setBusy(outcome);
    setProblem(null);
    const result = await reviewDetection(detection.id, { outcome });
    setBusy(null);
    if (result.kind === "unauthenticated") {
      router.replace("/");
    } else if (result.kind === "ok") {
      onDone(outcome, result.data);
    } else {
      setProblem(failureWords(result, t.reviewFailed));
    }
  }

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div
        role="group"
        aria-label={t.classifyGroup(typeWords(detection.type))}
        className="flex flex-wrap gap-2"
      >
        {REVIEW_OPTIONS.map((option) => (
          <Button
            key={option.value}
            variant="secondary"
            size="sm"
            busy={busy === option.value}
            busyLabel={t.classifying}
            disabled={busy !== null && busy !== option.value}
            data-detection-review={option.value}
            onClick={() => void classify(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      {problem === null ? null : (
        <p role="alert" className="text-xs text-feedback-error-text">
          {problem}
        </p>
      )}
    </div>
  );
}

/** One detection under a message: its words, its warning, and its classification or the gestures to make it. */
function DetectionItem({
  detection,
  onReviewed,
}: {
  detection: DetectionRow;
  onReviewed: (
    detection: DetectionRow,
    outcome: DetectionReviewOutcome,
    response: ReviewDetectionResponse,
  ) => void;
}) {
  const reviewed = reviewedWords(detection.review, formatDateTime);
  return (
    <li
      data-contact-detection={detection.type}
      className="flex min-w-0 flex-col gap-1"
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-primary">
        <span className="font-semibold break-words">
          {detectionLine(detection)}
        </span>
        {detection.sentDespiteWarning ? (
          <StatusBadge tone="warning" icon={TriangleAlertIcon}>
            {warningWords(detection)}
          </StatusBadge>
        ) : (
          <span className="text-text-secondary">{warningWords(detection)}</span>
        )}
      </p>
      {reviewed === null ? (
        <ReviewButtons
          detection={detection}
          onDone={(outcome, response) =>
            onReviewed(detection, outcome, response)
          }
        />
      ) : (
        <p className="text-xs text-text-secondary">{reviewed}</p>
      )}
    </li>
  );
}

/**
 * « Coordonnées détectées » under a message. Nothing is drawn while the read is under way, nor for a message with no
 * detection, nor for one the session may not read: the bubble is the one of any message (the author's and the reader's
 * own screens never draw this). A failed read says so and offers to read again.
 */
export function MessageDetections({
  messageId,
  state,
  onRetry,
  onReviewed,
}: {
  messageId: string;
  state: MessageDetectionsState | undefined;
  onRetry: (messageId: string) => void;
  onReviewed: (
    messageId: string,
    detectionId: string,
    outcome: DetectionReviewOutcome,
    reviewedAt: string,
  ) => void;
}) {
  const [closed, setClosed] = useState<string | null>(null);
  if (state === undefined || state.phase === "loading") {
    return null;
  }
  if (state.phase === "failed") {
    return (
      <div
        data-message-detections="failed"
        className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-secondary"
      >
        <span>{t.loadFailed}</span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onRetry(messageId)}
        >
          {t.retry}
        </Button>
      </div>
    );
  }
  if (state.detections.length === 0) {
    return null;
  }
  return (
    <section
      aria-label={t.listLabel}
      data-message-detections={messageId}
      className="mt-1 flex min-w-0 flex-col gap-2 border-t-(length:--border-width-thin) border-border-default pt-2"
    >
      <h4 className="text-xs font-semibold text-text-primary">{t.title}</h4>
      <ul className="flex min-w-0 flex-col gap-2">
        {sortedDetections(state.detections).map((detection) => (
          <DetectionItem
            key={detection.id}
            detection={detection}
            onReviewed={(row, outcome, response) => {
              onReviewed(messageId, row.id, outcome, response.reviewedAt);
              setClosed(alertClosedWords(response.alertClosedReason));
            }}
          />
        ))}
      </ul>
      {closed === null ? null : (
        <p role="status" className="text-xs text-text-secondary">
          {closed}
        </p>
      )}
    </section>
  );
}
