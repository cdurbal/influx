"use client";

// The lines of « À traiter » (M1) and « À faire » (C1) that the shared source gives (docs/mvp/17 M1, C1; jalons/l4k/
// vues-telephone.md §4): one row per kind, the sentence and its count, then the gesture that leads to the screen of
// state. The same sentences as the bell's menu, from the same translations. Pure drawing: which kinds, in which order and
// where they lead is attention-view.ts.
import { useLocale, useTranslations } from "next-intl";
import { ChevronRightIcon } from "@/components/ui/icons";
import { memberPagePath } from "@/lib/member-paths";
import type { AttentionLine } from "./attention-view";
import {
  ATTENTION_GO_CLASSES,
  ATTENTION_GO_ICON_CLASSES,
} from "./attention-classes";
import type { RowListItem } from "./ui/RowList";

/** The rows of a list of lines, ready for a `RowList` of the `tasks` variant. */
export function useAttentionRowItems(
  lines: readonly AttentionLine[],
): RowListItem[] {
  const t = useTranslations("member.attention");
  const locale = useLocale();
  return lines.map((line) => ({
    id: `attention-${line.kind}`,
    href: memberPagePath(line.page, locale),
    title: t(`kind.${line.kind}.text`, { count: line.count }),
    meta: (
      <span className={ATTENTION_GO_CLASSES}>
        {t(`kind.${line.kind}.action`)}
        <ChevronRightIcon
          aria-hidden="true"
          className={ATTENTION_GO_ICON_CLASSES}
        />
      </span>
    ),
  }));
}
