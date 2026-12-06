"use client";

// How the review and « Mon profil de marque » draw an answer (jalons/ruf, commit 09, modele-secu.md §7): an internal
// value is written « (privé) » and described by the one legend of the page, the frozen label of the internal layer
// (RU-30). Never a link: an address is a text (RUBS-5).
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import type { BrandRecapAnswer } from "./brand-recap";

/** The legend of the private values, once per page. */
export function PrivateLegend({ id }: { id: string }) {
  const t = useTranslations("brandProfile");
  return (
    <LayerBadge id={id} layer="internal" label={t("layer.internal")} wrap />
  );
}

/** The answers as the items of C07 or C42. */
export function useAnswerItems(legendId: string) {
  const t = useTranslations("brandProfile");
  return (answers: readonly BrandRecapAnswer[]) =>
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
