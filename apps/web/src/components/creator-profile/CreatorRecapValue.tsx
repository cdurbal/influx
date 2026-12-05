"use client";

// How the review and « Mon profil » draw an answer (jalons/ruf, commit 07, modele-secu.md §7): an internal value is
// written « (privé) » and described by the one legend of the page, the frozen label of the internal layer (RU-30).
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import type { RecapAnswer } from "./creator-recap";

/** The legend of the private values, once per page. */
export function PrivateLegend({ id }: { id: string }) {
  const t = useTranslations("creatorProfile");
  return (
    <LayerBadge id={id} layer="internal" label={t("layer.internal")} wrap />
  );
}

/** The answers as the items of C07 or C42. */
export function useAnswerItems(legendId: string) {
  const t = useTranslations("creatorProfile");
  return (answers: readonly RecapAnswer[]) =>
    answers.map(
      ({ label, value, internal }): { label: string; value: ReactNode } => ({
        label,
        value: internal ? (
          <span aria-describedby={legendId} data-private="">
            {t("recap.private", { value })}
          </span>
        ) : (
          <span className="wrap-anywhere whitespace-pre-line">{value}</span>
        ),
      }),
    );
}
