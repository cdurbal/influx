"use client";

// The words of the application (jalons/l4b line 06): the names of the networks, formats, topics, countries and audience
// bands from the translation files (04 R8: never the base's), a list as the language writes it, a day and a moment in
// the language of the screen. Shared by the block of the record and the application page.
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { previewLabelsOf } from "@/components/campaign/campaign-preview-labels";
import type { ApplicationWords } from "./application-view";

export type ApplicationTexts = ApplicationWords & {
  list: (items: readonly string[]) => string;
  civilDate: (date: string) => string;
  day: (iso: string) => string;
  moment: (iso: string) => string;
  time: (date: Date) => string;
};

export function useApplicationWords(): ApplicationTexts {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tProfile = useTranslations("creatorProfile");
  const locale = useLocale();
  return useMemo(() => {
    const labels = previewLabelsOf(t, tBrand, locale);
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
    const moment = new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      timeStyle: "short",
    });
    const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
    const band = (code: string): string => {
      const key = `reference.audience_band_short.${code}`;
      return tProfile.has(key as Parameters<typeof tProfile>[0])
        ? tProfile(key as Parameters<typeof tProfile>[0])
        : code;
    };
    return {
      network: (code) => labels.option("reference.network", code),
      format: (code) => labels.option("reference.format", code),
      topic: (code) => labels.option("reference.topic", code),
      country: labels.country,
      band,
      list: (items) => list.format(items),
      civilDate: labels.civilDate,
      day: (iso) => day.format(new Date(iso)),
      moment: (iso) => moment.format(new Date(iso)),
      time: (date) => time.format(date),
    };
  }, [t, tBrand, tProfile, locale]);
}
