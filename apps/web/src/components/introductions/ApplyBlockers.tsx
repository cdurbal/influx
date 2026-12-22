"use client";

// Why the creator cannot apply (docs/mvp/11 RG46, RG63, RG66; 17 §5.6, C6; jalons/l4b line 06; maquette
// mise-en-relation.js): one line per condition not met, each with its own message and the gesture that lifts it, the
// networks and formats named. « Un bouton désactivé sans explication est un défaut »: the button points to this list by
// `aria-describedby`. « Mes candidatures » (line 07) is the gesture of an application already sent and of the cap of
// active ones (EC-L4B-06-2 lifted).
import { useLocale, useTranslations } from "next-intl";
import type { SubmissionFormat } from "@influx/contracts/introductions";
import { Notice } from "@/components/member/ui/Notice";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref, type MemberPage } from "@/lib/member-paths";
import { formatLabelOf, type ApplyBlocker } from "./application-view";
import {
  BLOCKER_LIST_CLASSES,
  BLOCKER_ROW_CLASSES,
} from "./introductions-classes";
import type { ApplicationTexts } from "./use-application-words";

type BlockerLine = {
  text: string;
  gesture: { page: MemberPage; label: string } | null;
};

export function ApplyBlockers({
  id,
  blockers,
  campaignFormats,
  words,
}: {
  /** The id the unavailable button is described by. */
  id: string;
  blockers: readonly ApplyBlocker[];
  /** The formats the campaign asks for, named when the profile offers none of them. */
  campaignFormats: readonly SubmissionFormat[];
  words: ApplicationTexts;
}) {
  const t = useTranslations("introductions.application.blocked");
  const locale = useLocale() as AppLocale;
  const lineOf = (blocker: ApplyBlocker): BlockerLine => {
    switch (blocker.kind) {
      case "profileDraft":
        return {
          text: t("profileDraft"),
          gesture: { page: "accountProfile", label: t("profileDraftAction") },
        };
      case "accountInactive":
        return {
          text: t("accountInactive"),
          gesture: {
            page: "accountDetails",
            label: t("accountInactiveAction"),
          },
        };
      case "noFormat":
        return {
          text: t("noFormat", {
            formats: words.list(
              campaignFormats.map((format) => formatLabelOf(format, words)),
            ),
          }),
          gesture: { page: "accountProfile", label: t("noFormatAction") },
        };
      case "verifiedOnly":
        return {
          text: t("verifiedOnly", {
            networks: words.list(blocker.networks.map(words.network)),
          }),
          gesture: {
            page: "accountVerifications",
            label: t("verifiedOnlyAction"),
          },
        };
      case "alreadyApplied":
        return {
          text:
            blocker.appliedAt === null
              ? t("alreadyAppliedUndated")
              : t("alreadyApplied", { date: words.day(blocker.appliedAt) }),
          gesture: {
            page: "creatorApplications",
            label: t("alreadyAppliedAction"),
          },
        };
      case "activeCap":
        return {
          text: t("activeCap", { cap: blocker.cap }),
          gesture: {
            page: "creatorApplications",
            label: t("activeCapAction"),
          },
        };
      case "dailyCap":
        return {
          text:
            blocker.cap === null || blocker.releasesAt === null
              ? t("dailyCapUndated")
              : t("dailyCap", {
                  cap: blocker.cap,
                  date: words.moment(blocker.releasesAt),
                }),
          gesture: null,
        };
      case "campaignAttempts":
        return { text: t("campaignAttempts"), gesture: null };
      case "closed":
        return { text: t("closed"), gesture: null };
    }
  };
  return (
    <Notice tone="warning" announce={false}>
      <ul id={id} className={BLOCKER_LIST_CLASSES} data-apply-blockers="">
        {blockers.map((blocker) => {
          const line = lineOf(blocker);
          return (
            <li
              key={blocker.kind}
              className={BLOCKER_ROW_CLASSES}
              data-apply-blocker={blocker.kind}
            >
              <span>{line.text}</span>
              {line.gesture === null ? null : (
                <Link
                  href={memberPageHref(line.gesture.page, locale)}
                  className={TEXT_LINK_CLASSES}
                  data-apply-gesture={blocker.kind}
                >
                  {line.gesture.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </Notice>
  );
}
