"use client";

// The way to report and to block, in the sheet of the other party (docs/mvp/12 RG79, RG86; 17 §4.7): what the party may
// do about this exchange, never what the API did not offer (block and lifting follow `liftAllowed` and `blocked` as the
// API says them), and what became of the reports already made, handled or not, never the measure (RG84).
import { useTranslations } from "next-intl";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { reportCountsOf, type SafetyMode } from "./safety-view";
import {
  THREAD_SAFETY_ACTIONS_CLASSES,
  THREAD_SAFETY_CLASSES,
} from "./thread-classes";
import type { Safety } from "./use-safety";

/** The title of the section: the « Un souci ? » link of the header opens the sheet and puts the focus here. */
export const SAFETY_HEADING_ID = "thread-safety-heading";

export function SafetySection({
  conversationId,
  safety,
  canBlock = true,
  onAsk,
}: {
  conversationId: string;
  safety: Safety;
  /** False for a direct exchange with INFLUXX: there is no pair to block (L4J, 12 RG150). */
  canBlock?: boolean;
  onAsk: (mode: SafetyMode) => void;
}) {
  const t = useTranslations("conversations.thread");
  const { block } = safety;
  const counts = reportCountsOf(safety.reports, conversationId);
  return (
    <div className={THREAD_SAFETY_CLASSES} data-thread-safety="">
      <p
        id={SAFETY_HEADING_ID}
        tabIndex={-1}
        className="font-semibold text-text-primary"
      >
        {t("safety.heading")}
      </p>
      <div className={THREAD_SAFETY_ACTIONS_CLASSES}>
        <ActionLink
          aria-haspopup="dialog"
          onClick={() => onAsk("report")}
          data-thread-report=""
        >
          {t("safety.report.open")}
        </ActionLink>
        {block === null || !canBlock ? null : block.blocked ? (
          block.liftAllowed ? (
            <ActionLink
              aria-haspopup="dialog"
              onClick={() => onAsk("lift")}
              data-thread-lift=""
            >
              {t("safety.lift.open")}
            </ActionLink>
          ) : null
        ) : (
          <ActionLink
            aria-haspopup="dialog"
            onClick={() => onAsk("block")}
            data-thread-block=""
          >
            {t("safety.block.open")}
          </ActionLink>
        )}
      </div>
      {counts.pending + counts.handled === 0 ? null : (
        <p data-thread-reports="">
          {[
            counts.pending > 0
              ? t("safety.reports.pending", { count: counts.pending })
              : null,
            counts.handled > 0
              ? t("safety.reports.handled", { count: counts.handled })
              : null,
          ]
            .filter((line) => line !== null)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}
