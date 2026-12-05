"use client";

// The outcome of a contest, as its sentence says it (docs/mvp/08 RG73, RG77, CA52, CA53; jalons/l2f/textes.md), read on
// the screen of the contest (E14.4). The follow-up beside a network is « Mes vérifications » (E14.1; jalons/ruf, commit
// 04: the profile reads the state of the verification and leads there). The rules are dispute-view.ts's.
import type {
  CreatorVerificationLine,
  OwnDispute,
} from "@influx/contracts/verification";
import { useLocale, useTranslations } from "next-intl";
import { outcomeViewOf } from "./dispute-view";
import { formatVerificationDate } from "./verification-view";

/** The outcome of a contest, as its sentence says it (RG77 « notifié de l'issue avec un motif », CA53). */
export function OutcomeSentence({
  dispute,
  lines,
}: {
  dispute: OwnDispute;
  lines: readonly CreatorVerificationLine[];
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const view = outcomeViewOf(dispute, lines);
  if (view === null) {
    return null;
  }
  switch (view.key) {
    case "decision_confirmed":
      return (
        <p data-outcome={view.key}>
          {t("appeal.outcome.decision_confirmed", {
            reason: t(`refusal.reason.${view.reason}`),
          })}
        </p>
      );
    case "decision_confirmedBare":
      return (
        <p data-outcome={view.key}>
          {t("appeal.outcome.decision_confirmedBare")}
        </p>
      );
    case "new_request_needed":
      return (
        <p data-outcome={view.key}>{t("appeal.outcome.new_request_needed")}</p>
      );
    case "other":
      return (
        <p data-outcome={view.key}>
          {t("appeal.outcome.other")}{" "}
          <span data-agent-message="">{view.message}</span>
        </p>
      );
    case "decision_overturned":
      return (
        <p data-outcome={view.key}>
          {t("appeal.outcome.decision_overturned", {
            badge: t(`appeal.badgeName.${view.level}`),
            date: formatVerificationDate(view.decidedAt, locale),
          })}
        </p>
      );
  }
}
