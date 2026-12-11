"use client";

// The status of a network before its verifications are sent with the profile (D101; jalons/ruh, line 12; modele-ux.md
// §7; E14-Q9 amended): on the row of the list, under the title of the page and in the block « Publier ». It draws the
// status network-check-view.ts decides.
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import type { NetworkCheck } from "./network-check-view";

/**
 * The status of a network before the sending (RUH-12, B §7): words and a neutral icon, never `badge-check` nor the
 * tint of a verification (08 RG6, RG13); what is to be fixed in the warning tone, the words always saying it.
 */
export function NetworkCheckStatus({ check }: { check: NetworkCheck }) {
  const t = useTranslations("creatorProfile");
  switch (check.kind) {
    case "toRequest":
      return (
        <StatusBadge tone="neutral" variant="text" icon={CircleDashedIcon}>
          {t("networkCheck.toRequest")}
        </StatusBadge>
      );
    case "ready":
      return (
        <StatusBadge tone="neutral" variant="text" icon={CircleCheckIcon}>
          {check.captures === 0
            ? t("networkCheck.readyNoCapture")
            : t("networkCheck.ready", { count: check.captures })}
        </StatusBadge>
      );
    case "codeExpired":
      return (
        <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
          {t("networkCheck.codeExpired")}
        </StatusBadge>
      );
    case "captureFailed":
      return (
        <StatusBadge tone="warning" variant="text" icon={CircleAlertIcon}>
          {t("networkCheck.captureFailed")}
        </StatusBadge>
      );
  }
}
