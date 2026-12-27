"use client";

// The dossier of a report of queue 10, block by block in the order of the frame (docs/mvp/12 RG79 to RG85, RG140; 15
// C1, RG36; 17b §2.4 to §2.8; jalons/l4h/modele.md §5, §8; L4H-09): the report (thread, what is reported, reason,
// the SIDE of the reporter, dates), the way to the thread, the comment of the reporter as plain text, and what each
// side learns. Once decided, how it ended, in the column. The comment is a text node in a frame of its own,
// `dir="auto"`, every line break kept, long words broken, never cut. No account, e-mail nor phone (D46), no author of a
// message of an agent (C(27)), no amount (D48, D78).
import Link from "next/link";
import { messages } from "@/messages/fr";
import { cn, HELP_CLASSES } from "./auth-classes";
import { LINK_CLASSES } from "./bo-classes";
import { ClosedSummary } from "./DossierParts";
import {
  commentOf,
  decidedWordsOf,
  reasonWords,
  referenceWords,
  sideWords,
  targetWords,
  threadAddressOf,
  type ReportView,
} from "./reports-view";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { formatDateTime } from "./view-model";

const t = messages.reportsReview;

const COMMENT_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3",
  "text-sm break-words whitespace-pre-wrap text-text-primary",
);

/** « Signalement »: what is reported and by which side; the way to the thread, whose read is journaled. */
export function ReportSection({ view }: { view: ReportView }) {
  const { report } = view;
  return (
    <Section variant="bo" title={t.sections.report} data-review-block="report">
      <PropertyList
        items={[
          { label: t.reference, value: referenceWords(report) },
          { label: t.target, value: targetWords(report) },
          { label: t.reason, value: reasonWords(report.reasonCode) },
          { label: t.side, value: sideWords(report.reporterSide) },
          { label: t.createdAt, value: formatDateTime(report.createdAt) },
          { label: t.deadline, value: formatDateTime(report.slaDueAt) },
        ]}
      />
      <p className="text-sm">
        <Link
          href={threadAddressOf(report)}
          data-report-thread=""
          className={LINK_CLASSES}
        >
          {t.openThread}
        </Link>
      </p>
      <p className={HELP_CLASSES}>{t.openThreadHelp}</p>
    </Section>
  );
}

/** « Commentaire du signalant »: plain text, `dir="auto"`; none says so. */
export function CommentSection({ view }: { view: ReportView }) {
  const comment = commentOf(view.report);
  return (
    <Section
      variant="bo"
      title={t.sections.comment}
      data-review-block="comment"
    >
      {comment === null ? (
        <p className="text-sm text-text-primary">{t.commentNone}</p>
      ) : (
        <p data-report-comment dir="auto" className={COMMENT_CLASSES}>
          {comment}
        </p>
      )}
      <p className={HELP_CLASSES}>{t.commentHelp}</p>
    </Section>
  );
}

/** « Ce que chacun apprend »: the reporter reads « traité » only, the person reported is not told (RG83, RG84). */
export function EffectsSection() {
  return (
    <Section
      variant="bo"
      title={t.sections.effects}
      data-review-block="effects"
    >
      <ul className="flex flex-col gap-1 text-sm text-text-primary">
        <li>{t.effectsReporter}</li>
        <li>{t.effectsReported}</li>
      </ul>
    </Section>
  );
}

/** How a decided report ended, in the column: when and which decision, never the reporter's account. */
export function DecidedBlock({ view }: { view: ReportView }) {
  const line = decidedWordsOf(view.report);
  if (line === null) {
    return null;
  }
  return (
    <div data-report-decided="">
      <ClosedSummary lines={[line]} message={null} comment={null} />
    </div>
  );
}
